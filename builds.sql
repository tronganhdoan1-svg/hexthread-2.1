-- Select the MySQL database configured by MYSQL_DB before running this file.

CREATE TABLE IF NOT EXISTS users (
    uID INT NOT NULL AUTO_INCREMENT,
    username VARCHAR(80) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    highest_level INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (uID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS builds (
    id INT NOT NULL AUTO_INCREMENT,
    uID INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    FOREIGN KEY (uID) REFERENCES users(uID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS build_operators (
    build_id INT NOT NULL,
    operator VARCHAR(80) NOT NULL,
    slot INT NOT NULL,
    PRIMARY KEY (build_id, slot),
    FOREIGN KEY (build_id) REFERENCES builds(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS likes (
    uID INT NOT NULL,
    build_id INT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (uID, build_id),
    FOREIGN KEY (uID) REFERENCES users(uID),
    FOREIGN KEY (build_id) REFERENCES builds(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- base stats of each operator (change the numbers here or in phpMyAdmin)
CREATE TABLE IF NOT EXISTS character_stats (
    name VARCHAR(80) NOT NULL,
    hp INT NOT NULL,
    atk INT NOT NULL,
    def INT NOT NULL,
    spd INT NOT NULL,
    PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- IGNORE = running this file again keeps any numbers you changed
INSERT IGNORE INTO character_stats (name, hp, atk, def, spd) VALUES
    ('rubina',    160, 14, 18,  8),
    ('lorelei',   130, 16, 13, 12),
    ('mitsuzane', 100, 22,  8, 11),
    ('sunday',     90, 24,  7,  9),
    ('minami',    105, 10, 10, 13),
    ('orobas',    115, 17, 11, 10);

-- skill points spent in a saved build, one row per stat that got points
CREATE TABLE IF NOT EXISTS build_points (
    build_id INT NOT NULL,
    operator VARCHAR(80) NOT NULL,
    stat VARCHAR(10) NOT NULL,
    points INT NOT NULL,
    PRIMARY KEY (build_id, operator, stat),
    FOREIGN KEY (build_id) REFERENCES builds(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
