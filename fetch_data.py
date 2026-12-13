import json
import os
import re
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

VK_TOKEN = (
    os.environ.get("VK_SERVICE_TOKEN", "").strip()
    or "791cc88c791cc88c791cc88cf97a5a42187791c791cc88c1205a99d60bff7c13b70b35a"
)
RAW_GROUP_ID = os.environ.get("VK_GROUP_ID", "").strip() or "-26789463"
GROUP_ID = RAW_GROUP_ID if RAW_GROUP_ID.startswith("-") else f"-{RAW_GROUP_ID}"
KODIK_TOKEN = (
    os.environ.get("KODIK_API_TOKEN", "").strip()
    or "6ba1433dbc5fe8b6616c7befade0bd09"
)
VK_API_VERSION = "5.199"

KODIK_HOSTS = [
    "https://kodikapi.com",
    "https://kodik-api.com",
]

STATUS_LABELS = {
    "ongoing": "Онгоинг",
    "released": "Вышел",
    "anons": "Анонс",
}


def get_best_photo(sizes: list) -> str:
    if not sizes:
        return ""
    best = max(sizes, key=lambda s: s.get("width", 0) * s.get("height", 0))
    return best.get("url", "")


def normalize_url(url: str) -> str:
    if not url:
        return ""
    return f"https:{url}" if url.startswith("//") else url


def fetch_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=25) as resp:
        return json.loads(resp.read().decode("utf-8"))


def fetch_kodik_json(endpoint: str, params: dict) -> dict:
    query = urllib.parse.urlencode(params)
    last_error = None
    for host in KODIK_HOSTS:
        url = f"{host}{endpoint}?{query}"
        try:
            return fetch_json(url)
        except Exception as err:
            last_error = err
            continue
    raise RuntimeError(f"Не удалось подключиться к Kodik API: {last_error}")


def resolve_translation_id(cfg: dict) -> int | None:
    if cfg.get("translation_id"):
        return int(cfg["translation_id"])

    studio_name = (cfg.get("translation_name") or "").strip().lower()
    if not studio_name:
        return None

    data = fetch_kodik_json("/translations/v2", {"token": KODIK_TOKEN})
    for item in data.get("results", []):
        title = (item.get("title") or "").strip().lower()
        if title == studio_name or studio_name in title:
            print(f"Найдена озвучка: {item.get('title')} (id={item['id']})")
            return int(item["id"])

    return 1215


def extract_episode_number(text: str) -> int | None:
    patterns = [
        r"(?:серия|эпизод|ep|episode)\s*0*(\d+)",
        r"0*(\d+)\s*(?:серия|сер\.|эпизод|эп\.|из\s*\d+)",
        r"[\[\(\-\|]\s*0*(\d+)\s*[\]\)\-\|]",
    ]
    lower = text.lower()
    for pat in patterns:
        match = re.search(pat, lower)
        if match:
            return int(match.group(1))
    return None


def fetch_vk_wall_and_videos(tz_msk: timezone) -> tuple[list, list]:
    params = urllib.parse.urlencode({
        "owner_id": GROUP_ID,
        "count": 100,
        "filter": "owner",
        "access_token": VK_TOKEN,
        "v": VK_API_VERSION,
    })
    payload = fetch_json(f"https://api.vk.com/method/wall.get?{params}")
    if "error" in payload:
        raise RuntimeError(f"VK API Error: {payload['error']}")

    raw_items = payload.get("response", {}).get("items", [])
    posts_for_feed = []
    vk_videos_pool = []

    for item in raw_items:
        if item.get("marked_as_ads"):
            continue

        text = (item.get("text") or "").strip()
        attachments = item.get("attachments") or []
        if not text and not attachments:
            continue

        images = []
        first_video_embed = ""

        for att in attachments:
            att_type = att.get("type")
            if att_type == "photo":
                photo_url = get_best_photo(att["photo"].get("sizes", []))
                if photo_url and photo_url not in images:
                    images.append(photo_url)
            elif att_type == "video":
                vid = att["video"]
                video_cover = get_best_photo(vid.get("image", []))
                if video_cover and not images:
                    images.append(video_cover)

                owner_id = vid.get("owner_id")
                video_id = vid.get("id")
                access_key = vid.get("access_key", "")
                if owner_id and video_id:
                    key_part = f"&hash={access_key}" if access_key else ""
                    embed_url = (
                        f"https://vk.com/video_ext.php?oid={owner_id}"
                        f"&id={video_id}{key_part}&hd=2"
                    )
                    if not first_video_embed:
                        first_video_embed = embed_url

                    full_video_title = f"{vid.get('title', '')} {text}".strip()
                    vk_videos_pool.append({
                        "title": vid.get("title", ""),
                        "search_blob": full_video_title.lower(),
                        "episode": extract_episode_number(vid.get("title", "") or text),
                        "embed": embed_url,
                    })

        if len(posts_for_feed) < 12:
            dt = datetime.fromtimestamp(item["date"], tz=tz_msk).strftime("%d.%m.%Y %H:%M")
            post_id = item["id"]
            full_text = text if len(text) <= 4000 else text[:3997].rstrip() + "..."
            posts_for_feed.append({
                "id": post_id,
                "date": dt,
                "text": full_text,
                "image": images[0] if images else "",
                "images": images,
                "video_embed": first_video_embed,
                "url": f"https://vk.com/wall{GROUP_ID}_{post_id}",
            })

    return posts_for_feed, vk_videos_pool


def find_vk_link_for_episode(
    search_terms: list[str],
    ep_num: int,
    vk_videos_pool: list,
    manual_map: dict,
) -> str:
    if str(ep_num) in manual_map:
        return manual_map[str(ep_num)]

    clean_terms = [t.lower().strip() for t in search_terms if t and len(t.strip()) >= 3]
    for vid in vk_videos_pool:
        if vid["episode"] != ep_num:
            continue
        if any(term in vid["search_blob"] for term in clean_terms):
            return vid["embed"]

    return ""


def parse_kodik_item(
    item: dict,
    vk_videos_pool: list,
    custom_title: str = "",
    vk_query: str = "",
    manual_vk_map: dict | None = None,
) -> dict:
    manual_vk_map = manual_vk_map or {}
    material = item.get("material_data") or {}
    title = custom_title or item.get("title") or "Без названия"
    orig_title = item.get("title_orig") or ""
    poster = material.get("poster_url") or ""
    year = item.get("year") or material.get("year") or ""
    translation = (item.get("translation") or {}).get("title", "")
    base_link = normalize_url(item.get("link", ""))

    raw_status = (
        material.get("anime_status")
        or material.get("all_status")
        or item.get("status")
        or ""
    ).lower()
    status_label = STATUS_LABELS.get(raw_status, "")

    genres = (
        material.get("anime_genres")
        or material.get("all_genres")
        or material.get("genres")
        or []
    )
    if isinstance(genres, str):
        genres = [g.strip() for g in genres.split(",") if g.strip()]

    age_rating = (
        material.get("minimal_age")
        or material.get("rating_mpaa")
        or ""
    )
    if isinstance(age_rating, int) or str(age_rating).isdigit():
        age_rating = f"{age_rating}+"
    elif isinstance(age_rating, str) and age_rating:
        age_rating = age_rating.upper()

    description = (
        material.get("description")
        or material.get("anime_description")
        or ""
    ).strip()

    episodes_total = (
        material.get("episodes_total")
        or item.get("episodes_count")
        or 0
    )

    search_terms = [vk_query, custom_title, item.get("title", ""), orig_title]

    episodes = []
    seasons = item.get("seasons")

    if isinstance(seasons, dict) and seasons:
        for season_num in sorted(seasons.keys(), key=lambda x: int(x) if str(x).isdigit() else 0):
            season_data = seasons[season_num] or {}
            eps_dict = season_data.get("episodes") or {}
            for ep_num in sorted(eps_dict.keys(), key=lambda x: int(x) if str(x).isdigit() else 0):
                ep_val = eps_dict[ep_num]
                ep_link = ep_val.get("link") if isinstance(ep_val, dict) else ep_val
                if ep_link:
                    ep_int = int(ep_num) if str(ep_num).isdigit() else 1
                    vk_link = find_vk_link_for_episode(
                        search_terms, ep_int, vk_videos_pool, manual_vk_map
                    )
                    episodes.append({
                        "season": int(season_num) if str(season_num).isdigit() else 1,
                        "episode": ep_int,
                        "label": f"{ep_num} серия" if len(seasons) == 1 else f"С{season_num} Э{ep_num}",
                        "kodik": normalize_url(ep_link),
                        "vk": vk_link,
                    })
    else:
        if base_link:
            vk_link = find_vk_link_for_episode(search_terms, 1, vk_videos_pool, manual_vk_map)
            episodes.append({
                "season": 1,
                "episode": 1,
                "label": "Смотреть",
                "kodik": base_link,
                "vk": vk_link,
            })

    return {
        "id": item.get("id"),
        "title": title,
        "orig_title": orig_title,
        "year": year,
        "poster": poster,
        "translation": translation,
        "status": raw_status,
        "status_label": status_label,
        "age_rating": age_rating,
        "genres": genres,
        "description": description,
        "episodes_total": episodes_total,
        "episodes_count": len(episodes),
        "episodes": episodes,
    }


def fetch_kodik_releases(vk_videos_pool: list) -> list:
    with open("config.json", "r", encoding="utf-8") as f:
        cfg = json.load(f)

    translation_id = resolve_translation_id(cfg)
    limit = min(int(cfg.get("limit", 100)), 100)
    fetch_all_pages = bool(cfg.get("fetch_all_pages", True))
    configured_titles = cfg.get("titles") or []
    releases = []
    seen_ids = set()

    overrides = {}
    for entry in configured_titles:
        for key in ("shikimori_id", "kinopoisk_id", "mdl_id"):
            if entry.get(key):
                overrides[f"{key}:{entry[key]}"] = entry

    if translation_id:
        data = fetch_kodik_json(
            "/list",
            {
                "token": KODIK_TOKEN,
                "translation_id": translation_id,
                "with_episodes": "true",
                "with_material_data": "true",
                "limit": limit,
                "sort": "updated_at",
                "order": "desc",
            },
        )

        page_guard = 0
        while True:
            for item in data.get("results", []):
                ov = {}
                for key in ("shikimori_id", "kinopoisk_id", "mdl_id"):
                    if item.get(key) and f"{key}:{item[key]}" in overrides:
                        ov = overrides[f"{key}:{item[key]}"]
                        break

                parsed = parse_kodik_item(
                    item,
                    vk_videos_pool,
                    custom_title=ov.get("custom_title", ""),
                    vk_query=ov.get("vk_query", ""),
                    manual_vk_map=ov.get("vk_episodes") or {},
                )
                if parsed["id"] not in seen_ids and parsed["episodes"]:
                    seen_ids.add(parsed["id"])
                    releases.append(parsed)

            next_page_url = data.get("next_page")
            page_guard += 1
            if not fetch_all_pages or not next_page_url or page_guard >= 15:
                break

            data = fetch_json(next_page_url)

    for entry in configured_titles:
        query = {
            "token": KODIK_TOKEN,
            "with_episodes": "true",
            "with_material_data": "true",
        }
        if translation_id:
            query["translation_id"] = translation_id

        for key in ("shikimori_id", "kinopoisk_id", "mdl_id", "title"):
            if entry.get(key):
                query[key] = entry[key]
                break

        if len(query) <= 3:
            continue

        data = fetch_kodik_json("/search", query)
        results = data.get("results", [])
        if results:
            parsed = parse_kodik_item(
                results[0],
                vk_videos_pool,
                custom_title=entry.get("custom_title", ""),
                vk_query=entry.get("vk_query", ""),
                manual_vk_map=entry.get("vk_episodes") or {},
            )
            if parsed["id"] not in seen_ids and parsed["episodes"]:
                seen_ids.add(parsed["id"])
                releases.append(parsed)

    print(f"Всего собрано релизов Kodik: {len(releases)}")
    return releases


def main():
    tz_msk = timezone(timedelta(hours=3))
    now_iso = datetime.now(tz_msk).isoformat()
    clean_group_id = str(GROUP_ID).lstrip("-")

    posts, vk_videos_pool = fetch_vk_wall_and_videos(tz_msk)
    with open("posts.json", "w", encoding="utf-8") as f:
        json.dump(
            {
                "updated_at": now_iso,
                "group_id": int(clean_group_id),
                "group_url": f"https://vk.com/club{clean_group_id}",
                "items": posts,
            },
            f,
            ensure_ascii=False,
            indent=2,
        )

    releases = fetch_kodik_releases(vk_videos_pool)
    with open("releases.json", "w", encoding="utf-8") as f:
        json.dump({"updated_at": now_iso, "items": releases}, f, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
