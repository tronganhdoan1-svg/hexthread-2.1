import os

import mysql.connector
from dotenv import load_dotenv
from flask import (
    Flask, jsonify, redirect, render_template, request, session
)

load_dotenv()

# Serve the game's assets from their existing root-relative URLs.
app = Flask(__name__, static_folder="static", static_url_path="")
app.config["SECRET_KEY"] = os.getenv("SECRET_KEY")

# same ids as the cards in index.html
OPERATORS = ["rubina", "lorelei", "mitsuzane", "sunday", "minami", "orobas"]
MAX_SQUAD = 4

# skill points: shared by the whole squad
SKILL_POINTS = 10
STATS = ["hp", "atk", "def", "spd"]
# how much one skill point adds to each stat
STAT_GAINS = {"hp": 10, "atk": 2, "def": 2, "spd": 1}


def open_db(dictionary=False):
    conn = mysql.connector.connect(
        host=os.getenv("MYSQL_HOST"),
        user=os.getenv("MYSQL_USER"),
        password=os.getenv("MYSQL_PASSWORD"),
        database=os.getenv("MYSQL_DB")
    )
    return conn, conn.cursor(dictionary=dictionary)


def close_db(conn, cursor):
    cursor.close()
    conn.close()


def is_valid_id(value):
    return isinstance(value, int) and not isinstance(value, bool) and value >= 1


# points are stored like {"rubina-atk": 3, "rubina-spd": 1}
def load_points(cursor, build_id):
    cursor.execute(
        "SELECT operator, stat, points FROM build_points WHERE build_id = %s",
        (build_id,)
    )
    points = {}
    for row in cursor.fetchall():
        points[row["operator"] + "-" + row["stat"]] = row["points"]
    return points


@app.route("/")
def index():
    return render_template("index.html", user_id=session.get("uID"))


@app.route("/builds")
def builds_page():
    if not session.get("uID"):
        return redirect("/signin?next=/builds")
    return render_template("builds.html")


@app.route("/signup", methods=["GET", "POST"])
def signup():
    message = None
    if request.method == "POST":
        username = request.form.get("username", "").strip()
        password = request.form.get("password", "")
        if not username:
            message = "Username is required."
        elif not password:
            message = "Password is required."
        else:
            conn, cursor = open_db(dictionary=True)
            try:
                cursor.execute(
                    "SELECT uID FROM users WHERE username = %s",
                    (username,)
                )
                if cursor.fetchone() is not None:
                    message = "That username is already in use."
                else:
                    cursor.execute(
                        "INSERT INTO users (username, password) VALUES (%s, %s)",
                        (username, password)
                    )
                    conn.commit()
                    message = "Account created. You can now sign in."
            finally:
                close_db(conn, cursor)

    return render_template(
        "auth.html",
        mode="signup",
        title="CREATE ACCOUNT",
        button="SIGN UP",
        action="/signup",
        autocomplete="new-password",
        message=message
    )


@app.route("/signin", methods=["GET", "POST"])
def signin():
    message = None
    next_page = request.args.get("next")
    action = "/signin"
    if next_page == "/builds":
        action = "/signin?next=/builds"
    else:
        next_page = None

    if request.method == "POST":
        username = request.form.get("username", "").strip()
        password = request.form.get("password", "")
        if not username or not password:
            message = "Username and password are required."
        else:
            conn, cursor = open_db(dictionary=True)
            try:
                cursor.execute(
                    "SELECT uID, username, highest_level "
                    "FROM users WHERE username = %s AND password = %s",
                    (username, password)
                )
                user = cursor.fetchone()
                if user is None:
                    message = "The username or password is incorrect."
                elif not app.config["SECRET_KEY"]:
                    message = "Set SECRET_KEY in .env to enable build saving."
                else:
                    session["uID"] = user["uID"]
                    if next_page:
                        return redirect(next_page)
                    message = "Signed in as " + user["username"] + "."
            finally:
                close_db(conn, cursor)

    return render_template(
        "auth.html",
        mode="signin",
        title="SIGN IN",
        button="SIGN IN",
        action=action,
        autocomplete="current-password",
        message=message
    )


@app.route("/logout")
def logout():
    session.clear()
    return redirect("/")


@app.route("/api/stats")
def list_stats():
    conn, cursor = open_db(dictionary=True)
    try:
        cursor.execute("SELECT name, hp, atk, def, spd FROM character_stats")
        base_stats = {}
        for row in cursor.fetchall():
            base_stats[row["name"]] = row
        return jsonify(
            skill_points=SKILL_POINTS,
            gains=STAT_GAINS,
            base_stats=base_stats
        )
    finally:
        close_db(conn, cursor)


@app.route("/api/builds", methods=["POST"])
def create_build():
    # the user comes from the sign-in session, never from the browser's data
    uID = session.get("uID")
    if not is_valid_id(uID):
        return jsonify(error="Sign in to save builds"), 401

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="Expected a JSON object"), 400

    name = data.get("name")
    operators = data.get("operators")
    if not isinstance(name, str) or not name.strip():
        return jsonify(error="name is required"), 400
    name = name.strip()
    if len(name) > 100:
        return jsonify(error="name is too long"), 400

    if not isinstance(operators, list):
        return jsonify(error="operators must be a list"), 400
    if len(operators) < 1 or len(operators) > MAX_SQUAD:
        return jsonify(error="Pick 1 to 4 operators"), 400

    # every operator must be real, and picked only once
    checked = []
    for operator in operators:
        if operator not in OPERATORS:
            return jsonify(error="Unknown operator"), 400
        if operator in checked:
            return jsonify(error="Each operator can only be picked once"), 400
        checked.append(operator)

    # skill points: only counts squad members and real stats, ignores the rest
    sent_points = data.get("points", {})
    if not isinstance(sent_points, dict):
        return jsonify(error="points must be an object"), 400
    points = {}
    total = 0
    for operator in operators:
        for stat in STATS:
            key = operator + "-" + stat
            amount = sent_points.get(key, 0)
            if not isinstance(amount, int) or amount < 0:
                return jsonify(error="Points must be whole numbers"), 400
            if amount > 0:
                points[key] = amount
                total += amount
    if total > SKILL_POINTS:
        return jsonify(error="Too many skill points spent"), 400

    conn, cursor = open_db(dictionary=True)
    try:
        cursor.execute("SELECT uID FROM users WHERE uID = %s", (uID,))
        if cursor.fetchone() is None:
            return jsonify(error="User not found"), 404

        # the name lists the squad, so same name + same points = same build
        cursor.execute(
            "SELECT id FROM builds WHERE uID = %s AND name = %s",
            (uID, name)
        )
        for build in cursor.fetchall():
            if load_points(cursor, build["id"]) == points:
                return jsonify(error="You already saved this build."), 409

        cursor.execute(
            "INSERT INTO builds (uID, name) VALUES (%s, %s)",
            (uID, name)
        )
        build_id = cursor.lastrowid
        for slot, operator in enumerate(operators):
            cursor.execute(
                "INSERT INTO build_operators (build_id, operator, slot) "
                "VALUES (%s, %s, %s)",
                (build_id, operator, slot)
            )
        for operator in operators:
            for stat in STATS:
                key = operator + "-" + stat
                if key in points:
                    cursor.execute(
                        "INSERT INTO build_points (build_id, operator, stat, points) "
                        "VALUES (%s, %s, %s, %s)",
                        (build_id, operator, stat, points[key])
                    )
        conn.commit()
        return jsonify(id=build_id), 201
    finally:
        close_db(conn, cursor)


@app.route("/api/builds")
def list_builds():
    uID = session.get("uID")
    if not is_valid_id(uID):
        return jsonify(error="Sign in to browse builds"), 401

    conn, cursor = open_db(dictionary=True)
    try:
        cursor.execute("""
            SELECT builds.id, builds.name, builds.created_at,
                   users.username AS creator, COUNT(likes.uID) AS like_count,
                   EXISTS(
                       SELECT 1 FROM likes AS own_like
                       WHERE own_like.uID = %s AND own_like.build_id = builds.id
                   ) AS liked
            FROM builds
            JOIN users ON builds.uID = users.uID
            LEFT JOIN likes ON builds.id = likes.build_id
            GROUP BY builds.id, builds.name, builds.created_at, users.username
            ORDER BY builds.id DESC
        """, (uID,))
        builds = cursor.fetchall()

        if builds:
            build_ids = [build["id"] for build in builds]
            placeholders = ", ".join(["%s"] * len(build_ids))
            cursor.execute(
                "SELECT build_id, operator FROM build_operators "
                "WHERE build_id IN (" + placeholders + ") "
                "ORDER BY build_id, slot",
                tuple(build_ids)
            )
            operators_by_build = {build_id: [] for build_id in build_ids}
            for row in cursor.fetchall():
                operators_by_build[row["build_id"]].append(row["operator"])

            for build in builds:
                build["liked"] = bool(build["liked"])
                build["operators"] = operators_by_build[build["id"]]
                build["points"] = load_points(cursor, build["id"])

        return jsonify(builds=builds)
    finally:
        close_db(conn, cursor)


@app.route("/api/builds/<build_id>/like", methods=["POST"])
def like_build(build_id):
    if not build_id.isdigit() or int(build_id) < 1:
        return jsonify(error="Invalid build id"), 400
    build_id = int(build_id)

    uID = session.get("uID")
    if not is_valid_id(uID):
        return jsonify(error="Sign in to like builds"), 401

    conn, cursor = open_db()
    try:
        cursor.execute("SELECT id FROM builds WHERE id = %s", (build_id,))
        if cursor.fetchone() is None:
            return jsonify(error="Build not found"), 404

        cursor.execute("SELECT uID FROM users WHERE uID = %s", (uID,))
        if cursor.fetchone() is None:
            return jsonify(error="User not found"), 404

        cursor.execute(
            "SELECT uID FROM likes WHERE uID = %s AND build_id = %s",
            (uID, build_id)
        )
        if cursor.fetchone() is not None:
            return jsonify(error="User has already liked this build"), 409

        cursor.execute(
            "INSERT INTO likes (uID, build_id) VALUES (%s, %s)",
            (uID, build_id)
        )
        conn.commit()
        return jsonify(message="Build liked"), 201
    finally:
        close_db(conn, cursor)


@app.route("/api/builds/popular")
def popular_build():
    conn, cursor = open_db(dictionary=True)
    try:
        cursor.execute("""
            SELECT builds.id, builds.name, users.username AS creator,
                   COUNT(likes.uID) AS like_count
            FROM builds
            JOIN users ON builds.uID = users.uID
            LEFT JOIN likes ON builds.id = likes.build_id
            GROUP BY builds.id, builds.name, users.username
            ORDER BY like_count DESC, builds.id ASC
            LIMIT 1
        """)
        build = cursor.fetchone()
        if build is None:
            return jsonify(error="No builds found"), 404

        cursor.execute(
            "SELECT operator FROM build_operators "
            "WHERE build_id = %s ORDER BY slot",
            (build["id"],)
        )
        build["operators"] = [row["operator"] for row in cursor.fetchall()]
        build["points"] = load_points(cursor, build["id"])
        return jsonify(build)
    finally:
        close_db(conn, cursor)