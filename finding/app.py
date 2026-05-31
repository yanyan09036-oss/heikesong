import argparse
import json
from pathlib import Path

from flask import Flask, jsonify, render_template, render_template_string, request, send_from_directory, url_for


BASE_DIR = Path(__file__).resolve().parent
PUTING_DIR = BASE_DIR.parent / "puting"
MUSIC_DIR = BASE_DIR.parent / "music"
LEVEL1_DIR = BASE_DIR.parent / "flask_game"
LEVEL1_STATIC_DIR = LEVEL1_DIR / "static"
LEVEL1_TEMP_DIR = LEVEL1_DIR / "temp"
LEVEL1_TEMPBGM_DIR = LEVEL1_DIR / "tempbgm"
LEVEL1_BGM1_DIR = LEVEL1_DIR / "bgm1"
LEVEL1_BGM2_DIR = LEVEL1_DIR / "bgm2"
LEVEL1_BGM3_DIR = LEVEL1_DIR / "bgm3"
LEVEL1_BGM4_DIR = LEVEL1_DIR / "bgm4"
LEVEL2_DIR = BASE_DIR.parent / "黑客松关卡2"
LEVEL2_STATIC_DIR = LEVEL2_DIR / "static"
LEVEL2_GAME_STATIC_DIR = LEVEL2_DIR / "game" / "static"
LEVEL2_VOICE_DIR = LEVEL2_DIR / "voice"
LEVEL2_SCORE_FILE = LEVEL2_DIR / "scores.json"
MAX_LEVEL2_SCORES = 10

app = Flask(__name__)

SCENE_EMPTY_IMAGE = "0c1654e1-2c24-4ced-926d-35fe4556a6e3.webp"
SCENE_ITEMS_IMAGE = "25f8dd34-2e8b-4114-8237-51150183c103.webp"
COMPLETE_IMAGE = "ChatGPT Image 2026年5月30日 13_58_42.webp"
PUZZLE_BACKGROUND_IMAGE = "ChatGPT Image 2026年5月30日 19_02_31.webp"
ASSEMBLE_PIECE_IMAGES = [
    next(PUTING_DIR.glob("*13_52_33*1*_transparent.webp")).name,
    next(PUTING_DIR.glob("*13_52_40*2*_transparent.webp")).name,
    next(PUTING_DIR.glob("*13_52_46*3*_transparent.webp")).name,
    next(PUTING_DIR.glob("*13_52_53*4*_transparent.webp")).name,
    next(PUTING_DIR.glob("*13_53_02*5*_transparent.webp")).name,
    next(PUTING_DIR.glob("*13_53_10*6*_transparent.webp")).name,
    next(PUTING_DIR.glob("*13_53_23*7*_transparent.webp")).name,
    next(PUTING_DIR.glob("*13_53_35*8*_transparent.webp")).name,
]

ITEMS = [
    {
        "id": "glove",
        "name": "旧手套",
        "image": "images/items/item_glove.webp",
        "assemble_image": ASSEMBLE_PIECE_IMAGES[0],
        "x": 10.5,
        "y": 30,
        "w": 10.5,
        "piece_w": 29,
    },
    {
        "id": "spoon",
        "name": "蓝勺子",
        "image": "images/items/item_spoon.webp",
        "assemble_image": ASSEMBLE_PIECE_IMAGES[1],
        "x": 21,
        "y": 58,
        "w": 5.2,
        "piece_w": 15,
    },
    {
        "id": "mitten",
        "name": "补丁手套",
        "image": "images/items/item_mitten.webp",
        "assemble_image": ASSEMBLE_PIECE_IMAGES[2],
        "x": 8.5,
        "y": 80,
        "w": 7.5,
        "piece_w": 18,
    },
    {
        "id": "mug",
        "name": "红杯子",
        "image": "images/items/item_mug.webp",
        "assemble_image": ASSEMBLE_PIECE_IMAGES[3],
        "x": 32,
        "y": 72,
        "w": 8.2,
        "piece_w": 25,
    },
    {
        "id": "camera",
        "name": "相机",
        "image": "images/items/item_camera.webp",
        "assemble_image": ASSEMBLE_PIECE_IMAGES[4],
        "x": 20,
        "y": 86,
        "w": 10,
        "piece_w": 29,
    },
    {
        "id": "wheel",
        "name": "车轮",
        "image": "images/items/item_wheel.webp",
        "assemble_image": ASSEMBLE_PIECE_IMAGES[5],
        "x": 74,
        "y": 84,
        "w": 8.5,
        "piece_w": 28,
    },
    {
        "id": "boot",
        "name": "旧靴子",
        "image": "images/items/item_boot.webp",
        "assemble_image": ASSEMBLE_PIECE_IMAGES[6],
        "x": 28,
        "y": 93,
        "w": 8.5,
        "piece_w": 24,
    },
    {
        "id": "porthole",
        "name": "圆盖子",
        "image": "images/items/item_porthole.webp",
        "assemble_image": ASSEMBLE_PIECE_IMAGES[7],
        "x": 61,
        "y": 28,
        "w": 8,
        "piece_w": 30,
    },
]


def _load_level2_scores():
    if not LEVEL2_SCORE_FILE.exists():
        return []
    try:
        with LEVEL2_SCORE_FILE.open("r", encoding="utf-8") as file:
            data = json.load(file)
        if isinstance(data, list):
            return data
    except (json.JSONDecodeError, OSError):
        pass
    return []


def _save_level2_scores(scores):
    with LEVEL2_SCORE_FILE.open("w", encoding="utf-8") as file:
        json.dump(scores, file, ensure_ascii=False, indent=2)


def _render_level1_template(template_name, **context):
    template = (LEVEL1_DIR / "templates" / template_name).read_text(encoding="utf-8")
    return render_template_string(template, **context)


@app.route("/")
def index():
    return render_template(
        "index.html",
        scene_empty_image=SCENE_EMPTY_IMAGE,
        scene_items_image=SCENE_ITEMS_IMAGE,
        complete_image=COMPLETE_IMAGE,
        puzzle_background_image=PUZZLE_BACKGROUND_IMAGE,
        items=ITEMS,
    )


@app.route("/asset/<path:filename>")
def asset(filename):
    return send_from_directory(BASE_DIR, filename)


@app.route("/puting-asset/<path:filename>")
def puting_asset(filename):
    return send_from_directory(PUTING_DIR, filename)


@app.route("/music/<path:filename>")
def music_asset(filename):
    return send_from_directory(MUSIC_DIR, filename)


@app.route("/root-asset/<path:filename>")
def root_asset(filename):
    return send_from_directory(BASE_DIR.parent, filename)


@app.route("/level1")
def level1():
    return _render_level1_template(
        "index.html",
        pic1=url_for("level1_temp", filename="pic1.webp"),
        pic3=url_for("level1_temp", filename="pic3.webp"),
        gamepad=url_for("level1_static", filename="images/gamepad.png"),
        console=url_for("level1_static", filename="images/console.png"),
        killer_bgm=url_for("level1_tempbgm", filename="Killer.mp3"),
        pokemon_bgm=url_for("level1_tempbgm", filename="Pokemon.mp3"),
    )


@app.route("/level1/complete")
def level1_complete():
    return _render_level1_template(
        "complete.html",
        rhythm_next_url=url_for("level1_next"),
        rhythm_bgm_url=url_for("level1_temp", filename="bgm_osu_audio.mp3"),
        rhythm_beatmap_url=url_for("level1_static", filename="data/bgm_beatmap.json"),
        rhythm_speed_accel=0,
    )


@app.route("/level1/suki")
def level1_suki():
    return _render_level1_template(
        "complete.html",
        rhythm_next_url=url_for("level1_next"),
        rhythm_bgm_url=url_for("level1_bgm1", filename="suki_audio.mp3"),
        rhythm_beatmap_url=url_for("level1_static", filename="data/suki_beatmap.json"),
        rhythm_speed_accel=0,
    )


@app.route("/level1/magenta-potion")
def level1_magenta_potion():
    return _render_level1_template(
        "complete.html",
        rhythm_next_url=url_for("level1_next"),
        rhythm_bgm_url=url_for("level1_bgm2", filename="magenta_potion_audio.mp3"),
        rhythm_beatmap_url=url_for("level1_static", filename="data/magenta_potion_beatmap.json"),
        rhythm_speed_accel=0,
    )


@app.route("/level1/sparkle")
def level1_sparkle():
    return _render_level1_template(
        "complete.html",
        rhythm_next_url=url_for("level1_next"),
        rhythm_bgm_url=url_for("level1_bgm3", filename="sparkle_audio.mp3"),
        rhythm_beatmap_url=url_for("level1_static", filename="data/sparkle_beatmap.json"),
        rhythm_speed_accel=0,
    )


@app.route("/level1/one-last-kiss")
def level1_one_last_kiss():
    return _render_level1_template(
        "complete.html",
        rhythm_next_url=url_for("level1_next"),
        rhythm_bgm_url=url_for("level1_bgm4", filename="one_last_kiss_audio.mp3"),
        rhythm_beatmap_url=url_for("level1_static", filename="data/one_last_kiss_beatmap.json"),
        rhythm_speed_accel=0,
    )


@app.route("/level1/next")
def level1_next():
    return _render_level1_template(
        "next.html",
        suki_url=url_for("level1_suki"),
        magenta_potion_url=url_for("level1_magenta_potion"),
        sparkle_url=url_for("level1_sparkle"),
        one_last_kiss_url=url_for("level1_one_last_kiss"),
    )


@app.route("/level1-static/<path:filename>")
def level1_static(filename):
    return send_from_directory(LEVEL1_STATIC_DIR, filename)


@app.route("/level1-temp/<path:filename>")
def level1_temp(filename):
    return send_from_directory(LEVEL1_TEMP_DIR, filename)


@app.route("/level1-tempbgm/<path:filename>")
def level1_tempbgm(filename):
    return send_from_directory(LEVEL1_TEMPBGM_DIR, filename)


@app.route("/level1-bgm1/<path:filename>")
def level1_bgm1(filename):
    return send_from_directory(LEVEL1_BGM1_DIR, filename)


@app.route("/level1-bgm2/<path:filename>")
def level1_bgm2(filename):
    return send_from_directory(LEVEL1_BGM2_DIR, filename)


@app.route("/level1-bgm3/<path:filename>")
def level1_bgm3(filename):
    return send_from_directory(LEVEL1_BGM3_DIR, filename)


@app.route("/level1-bgm4/<path:filename>")
def level1_bgm4(filename):
    return send_from_directory(LEVEL1_BGM4_DIR, filename)


@app.route("/level2")
def level2():
    template = (LEVEL2_DIR / "templates" / "index.html").read_text(encoding="utf-8")
    return render_template_string(template)


@app.route("/level2/car-game")
def level2_car_game():
    template = (LEVEL2_DIR / "templates" / "car_game.html").read_text(encoding="utf-8")
    return render_template_string(template)


@app.route("/level2-static/<path:filename>")
def level2_static(filename):
    return send_from_directory(LEVEL2_STATIC_DIR, filename)


@app.route("/level2-car-static/<path:filename>")
def level2_car_static(filename):
    return send_from_directory(LEVEL2_GAME_STATIC_DIR, filename)


@app.route("/level2-voice/<path:filename>")
def level2_voice(filename):
    return send_from_directory(LEVEL2_VOICE_DIR, filename)


@app.route("/level2/api/scores", methods=["GET"])
def get_level2_scores():
    scores = sorted(_load_level2_scores(), key=lambda score: score.get("score", 0), reverse=True)
    return jsonify(scores[:MAX_LEVEL2_SCORES])


@app.route("/level2/api/scores", methods=["POST"])
def add_level2_score():
    payload = request.get_json(silent=True) or {}
    name = str(payload.get("name", "玩家")).strip()[:12] or "玩家"
    try:
        score = int(payload.get("score", 0))
    except (TypeError, ValueError):
        score = 0
    score = max(0, min(score, 10_000_000))

    scores = _load_level2_scores()
    scores.append({"name": name, "score": score})
    scores.sort(key=lambda item: item.get("score", 0), reverse=True)
    scores = scores[:MAX_LEVEL2_SCORES]
    _save_level2_scores(scores)

    rank = next((index for index, item in enumerate(scores) if item["score"] == score), -1) + 1
    return jsonify({"ok": True, "rank": rank, "scores": scores})


def _parse_args():
    parser = argparse.ArgumentParser(description="Run the old-star voyage Flask game.")
    parser.add_argument("--preview", action="store_true", help="Run a safe local server for ngrok preview.")
    parser.add_argument("--host", default=None, help="Host to bind. Defaults to 127.0.0.1.")
    parser.add_argument("--port", type=int, default=None, help="Port to bind.")
    return parser.parse_args()


if __name__ == "__main__":
    args = _parse_args()
    if args.preview:
        app.run(
            debug=False,
            use_reloader=False,
            host=args.host or "127.0.0.1",
            port=args.port or 5000,
        )
    else:
        app.run(
            debug=True,
            host=args.host or "127.0.0.1",
            port=args.port or 5055,
        )
