# Creates the tables from builds.sql. Safe to run on every deploy.
from pathlib import Path

from app import close_db, open_db

lines = Path(__file__).with_name("builds.sql").read_text().splitlines()
sql = "\n".join(line for line in lines if not line.startswith("--"))

conn, cursor = open_db()
try:
    for statement in sql.split(";"):
        if statement.strip():
            cursor.execute(statement)
    conn.commit()
finally:
    close_db(conn, cursor)
