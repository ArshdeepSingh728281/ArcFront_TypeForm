-- A single SQLite statement includes all its trigger writes, even over REST.
CREATE VIEW IF NOT EXISTS form_writes AS
SELECT id, draft AS expected, published AS live, NULL AS body FROM forms WHERE 0;

CREATE TRIGGER IF NOT EXISTS write_version INSTEAD OF INSERT ON form_writes
BEGIN
  INSERT INTO forms (id, draft) SELECT NEW.id, 1 WHERE NEW.expected = 0;
  SELECT RAISE(ABORT, 'stale_revision') WHERE NEW.expected > 0 AND NOT EXISTS
    (SELECT 1 FROM forms WHERE id = NEW.id AND draft = NEW.expected);
  INSERT INTO versions VALUES (NEW.id, NEW.expected + 1, NEW.body);
  UPDATE forms SET draft = NEW.expected + 1, published = NEW.live WHERE id = NEW.id;
  DELETE FROM versions WHERE form_id = NEW.id
    AND rev NOT IN (NEW.expected + 1, coalesce(NEW.live, 0))
    AND NOT EXISTS (SELECT 1 FROM submissions WHERE form_id = NEW.id AND rev = versions.rev);
END;

CREATE VIEW IF NOT EXISTS response_writes AS
SELECT form_id, rev, NULL AS body FROM submissions WHERE 0;

CREATE TRIGGER IF NOT EXISTS write_response INSTEAD OF INSERT ON response_writes
BEGIN
  SELECT RAISE(ABORT, 'stale_revision') WHERE NOT EXISTS
    (SELECT 1 FROM forms WHERE id = NEW.form_id AND published = NEW.rev);
  INSERT INTO submissions(form_id, rev) VALUES (NEW.form_id, NEW.rev);
  INSERT INTO answers(submission, question, value)
    SELECT (SELECT last_insert_rowid()), key, value FROM json_each(NEW.body);
END;
