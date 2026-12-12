CREATE VIEW IF NOT EXISTS response_writes_v2 AS
SELECT form_id, rev, NULL AS body, NULL AS metadata FROM submissions WHERE 0;

CREATE TRIGGER IF NOT EXISTS write_response_v2 INSTEAD OF INSERT ON response_writes_v2
BEGIN
  SELECT RAISE(ABORT, 'stale_revision') WHERE NOT EXISTS
    (SELECT 1 FROM forms WHERE id = NEW.form_id AND published = NEW.rev);
  INSERT INTO submissions(form_id, rev) VALUES (NEW.form_id, NEW.rev);
  INSERT INTO submission_context(submission, country, device, platform, browser)
    VALUES (last_insert_rowid(), NEW.metadata->>'$.country', NEW.metadata->>'$.device',
            NEW.metadata->>'$.platform', NEW.metadata->>'$.browser');
  -- submission_context uses the same integer primary key as its parent.
  INSERT INTO answers(submission, question, value)
    SELECT (SELECT last_insert_rowid()), key, value FROM json_each(NEW.body);
END;
