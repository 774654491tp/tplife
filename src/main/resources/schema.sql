CREATE TABLE IF NOT EXISTS study_plan (
    id INTEGER PRIMARY KEY,
    revision BIGINT NOT NULL,
    payload CLOB
);
INSERT INTO study_plan(id, revision)
    SELECT 1, 0 WHERE NOT EXISTS (SELECT 1 FROM study_plan WHERE id = 1);

CREATE TABLE IF NOT EXISTS job_feed (
    id INTEGER PRIMARY KEY,
    payload CLOB NOT NULL
);
