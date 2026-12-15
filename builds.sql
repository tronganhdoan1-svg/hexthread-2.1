-- Select the MySQL database configured by MYSQL_DB before running this file.
-- These drops rebuild the tables and delete any existing data.
DROP TABLE IF EXISTS likes;
DROP TABLE IF EXISTS build_operators;
DROP TABLE IF EXISTS builds;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
    uID INT NOT NULL AUTO_INCREMENT,
    username VARCHAR(80) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    highest_level INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (uID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE builds (
    id INT NOT NULL AUTO_INCREMENT,
    uID INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    FOREIGN KEY (uID) REFERENCES users(uID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE build_operators (
    build_id INT NOT NULL,
    operator VARCHAR(80) NOT NULL,
    slot INT NOT NULL,
    PRIMARY KEY (build_id, slot),
    FOREIGN KEY (build_id) REFERENCES builds(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE likes (
    uID INT NOT NULL,
    build_id INT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (uID, build_id),
    FOREIGN KEY (uID) REFERENCES users(uID),
    FOREIGN KEY (build_id) REFERENCES builds(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
