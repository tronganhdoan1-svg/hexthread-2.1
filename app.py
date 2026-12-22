import os

import mysql.connector
from dotenv import load_dotenv
from flask import (
    Flask, jsonify, redirect, render_template, request, session
)
from werkzeug.security import check_password_hash, generate_password_hash

load_dotenv()

# Serve the game's assets from their existing root-relative URLs.
app = Flask(__name__, static_folder="static", static_url_path="")
app.config["SECRET_KEY"] = os.getenv("SECRET_KEY")

# same ids as the cards in index.html
OPERATORS = ["rubina", "lorelei", "mitsuzane", "sunday", "minami", "orobas"]
MAX_SQUAD = 4
MAX_NAME = 60      # longest name a player can give a squad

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


def load_operators(cursor, build_id):
    cursor.execute(
        "SELECT operator FROM build_operators WHERE build_id = %s ORDER BY slot",
        (build_id,)
    )
    operators = []
    for row in cursor.fetchall():
        operators.append(row["operator"])
    return operators


@app.route("/")
def index():
    # right after signing in, skip the start screen once
    skip_start = session.pop("skip_start", False)
    return render_template(
        "index.html",
        user_id=session.get("uID"),
        username=session.get("username"),
        skip_start=skip_start
    )


@app.route("/builds")
def builds_page():
    if not session.get("uID"):
        return redirect("/signin?next=/builds")
    return render_template("builds.html", username=session.get("username"))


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
                        (username, generate_password_hash(password))
                    )
                    conn.commit()
                    return redirect("/signin?created=1")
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
    if request.args.get("created"):
        message = "Account created. You can now sign in."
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
                    "SELECT uID, username, password FROM users WHERE username = %s",
                    (username,)
                )
                user = cursor.fetchone()
                if user is None or not check_password_hash(user["password"], password):
                    message = "The username or password is incorrect."
                elif not app.config["SECRET_KEY"]:
                    message = "Set SECRET_KEY in .env to enable build saving."
                else:
                    session["uID"] = user["uID"]
                    session["username"] = user["username"]
                    session["skip_start"] = True
                    if next_page:
                        return redirect(next_page)
                    return redirect("/")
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
    if not uID:
        return jsonify(error="Sign in to save builds"), 401

    data = request.get_json()
    operators = data["operators"]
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
    sent_points = data["points"]
    points = {}
    total = 0
    for operator in operators:
        for stat in STATS:
            key = operator + "-" + stat
            amount = int(sent_points.get(key, 0))
            if amount < 0:
                return jsonify(error="Points can't be negative"), 400
            if amount > 0:
                points[key] = amount
                total += amount
    if total > SKILL_POINTS:
        return jsonify(error="Too many skill points spent"), 400

    # the starting name, until the player renames it: "Squad: rubina, sunday"
    name = "Squad: " + ", ".join(operators)

    conn, cursor = open_db(dictionary=True)
    try:
        cursor.execute("SELECT uID FROM users WHERE uID = %s", (uID,))
        if cursor.fetchone() is None:
            return jsonify(error="User not found"), 404

        # same operators + same points = same build, whatever it's called
        cursor.execute("SELECT id FROM builds WHERE uID = %s", (uID,))
        for build in cursor.fetchall():
            same_squad = load_operators(cursor, build["id"]) == operators
            same_points = load_points(cursor, build["id"]) == points
            if same_squad and same_points:
                return jsonify(error="You already saved this build."), 409

        cursor.execute(
            "INSERT INTO builds (uID, name) VALUES (%s, %s)",
            (uID, name)
        )
        build_id = cursor.lastrowid
        slot = 0
        for operator in operators:
            cursor.execute(
                "INSERT INTO build_operators (build_id, operator, slot) "
                "VALUES (%s, %s, %s)",
                (build_id, operator, slot)
            )
            slot += 1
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
    if not uID:
        return jsonify(error="Sign in to browse builds"), 401

    conn, cursor = open_db(dictionary=True)
    try:
        cursor.execute("""
            SELECT builds.id, builds.uID, builds.name, builds.created_at,
                   users.username AS creator, COUNT(likes.uID) AS like_count,
                   EXISTS(
                       SELECT 1 FROM likes AS own_like
                       WHERE own_like.uID = %s AND own_like.build_id = builds.id
                   ) AS liked
            FROM builds
            JOIN users ON builds.uID = users.uID
            LEFT JOIN likes ON builds.id = likes.build_id
            GROUP BY builds.id, builds.uID, builds.name, builds.created_at, users.username
            ORDER BY builds.id DESC
        """, (uID,))
        builds = cursor.fetchall()

        for build in builds:
            build["liked"] = bool(build["liked"])
            build["mine"] = build["uID"] == uID
            build["operators"] = load_operators(cursor, build["id"])
            build["points"] = load_points(cursor, build["id"])

        return jsonify(builds=builds)
    finally:
        close_db(conn, cursor)


# the build, but only if it belongs to the signed-in player (otherwise None)
def get_own_build(cursor, build_id):
    cursor.execute(
        "SELECT id, name FROM builds WHERE id = %s AND uID = %s",
        (build_id, session.get("uID"))
    )
    return cursor.fetchone()


@app.route("/edit/<build_id>")
def edit(build_id):
    conn, cursor = open_db(dictionary=True)
    try:
        row = get_own_build(cursor, build_id)
    finally:
        close_db(conn, cursor)

    if row is None:
        return redirect("/builds")
    return render_template("edit.html", row=row)


@app.route("/confirm-edit", methods=["POST"])
def confirm_edit():
    name = request.form.get("name", "").strip()

    conn, cursor = open_db(dictionary=True)
    try:
        row = get_own_build(cursor, request.form.get("build_id"))
        if row is None:
            return redirect("/builds")
        if not name or len(name) > MAX_NAME:
            message = "The name needs 1 to " + str(MAX_NAME) + " characters."
            return render_template("edit.html", row=row, message=message)

        cursor.execute("UPDATE builds SET name = %s WHERE id = %s", (name, row["id"]))
        conn.commit()
        return redirect("/builds")
    finally:
        close_db(conn, cursor)


@app.route("/delete/<build_id>")
def delete(build_id):
    conn, cursor = open_db(dictionary=True)
    try:
        row = get_own_build(cursor, build_id)
    finally:
        close_db(conn, cursor)

    if row is None:
        return redirect("/builds")
    return render_template("delete.html", row=row)


@app.route("/confirm-delete", methods=["POST"])
def confirm_delete():
    conn, cursor = open_db(dictionary=True)
    try:
        row = get_own_build(cursor, request.form.get("build_id"))
        if row is None:
            return redirect("/builds")

        # the rows that point at the build have to go first
        cursor.execute("DELETE FROM likes WHERE build_id = %s", (row["id"],))
        cursor.execute("DELETE FROM build_points WHERE build_id = %s", (row["id"],))
        cursor.execute("DELETE FROM build_operators WHERE build_id = %s", (row["id"],))
        cursor.execute("DELETE FROM builds WHERE id = %s", (row["id"],))
        conn.commit()
        return redirect("/builds")
    finally:
        close_db(conn, cursor)


@app.route("/api/builds/<build_id>/like", methods=["POST"])
def like_build(build_id):
    if not build_id.isdigit() or int(build_id) < 1:
        return jsonify(error="Invalid build id"), 400
    build_id = int(build_id)

    uID = session.get("uID")
    if not uID:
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

        build["operators"] = load_operators(cursor, build["id"])
        build["points"] = load_points(cursor, build["id"])
        return jsonify(build)
    finally:
        close_db(conn, cursor)