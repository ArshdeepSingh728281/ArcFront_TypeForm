CREATE VIEW IF NOT EXISTS initial_data AS SELECT NULL AS body WHERE 0;
CREATE TRIGGER IF NOT EXISTS import_once INSTEAD OF INSERT ON initial_data
BEGIN
  SELECT RAISE(ABORT, 'already_initialized') WHERE EXISTS (SELECT 1 FROM forms);
  INSERT INTO forms(id,draft)
    SELECT value->>'$.id',value->>'$.draft' FROM json_each(NEW.body,'$.forms');
  INSERT INTO versions
    SELECT value->>'$.form_id',value->>'$.rev',value->>'$.definition'
    FROM json_each(NEW.body,'$.versions');
  UPDATE forms SET published=(
    SELECT value->>'$.published' FROM json_each(NEW.body,'$.forms') j
    WHERE j.value->>'$.id'=forms.id);
  INSERT INTO submissions
    SELECT value->>'$.id',value->>'$.form_id',value->>'$.rev',value->>'$.created'
    FROM json_each(NEW.body,'$.submissions');
  INSERT INTO answers
    SELECT value->>'$.submission',value->>'$.question',value->>'$.value'
    FROM json_each(NEW.body,'$.answers');
  INSERT INTO submission_context
    SELECT value->>'$.submission',value->>'$.country',value->>'$.device',
           value->>'$.platform',value->>'$.browser'
    FROM json_each(NEW.body,'$.submission_context');
END;
