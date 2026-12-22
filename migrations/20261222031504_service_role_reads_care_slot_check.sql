-- service_role (server code, seed, tests) also writes care_schedules, whose CHECK calls this function.
grant usage on schema private to service_role;
grant execute on function private.valid_care_slots(jsonb) to service_role;