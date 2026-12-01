alter table public.tasks
  add column if not exists customer_code text;

do $migration$
declare
  function_source text;
  original text;
  replacement text;
begin
  function_source := pg_get_functiondef(
    'public.create_cleaning_task(text,text,text,public.task_priority,date,date,numeric,uuid[],jsonb,jsonb,jsonb,numeric,text,boolean)'::regprocedure
  );
  function_source := replace(function_source, chr(13), '');

  original := $old$
  if length(trim(coalesce(customer->>'customer_name','')))<2 or length(trim(coalesce(customer->>'apartment_number','')))<1
    or length(trim(coalesce(customer->>'apartment_block','')))<1 or length(trim(coalesce(customer->>'customer_address','')))<3
    or length(trim(coalesce(customer->>'customer_phone','')))<5 then raise exception 'Complete all customer details' using errcode='22023'; end if;
$old$;
  original := replace(original, chr(13), '');
  replacement := $new$
  if jsonb_typeof(customer) is distinct from 'object'
    or length(trim(coalesce(customer->>'customer_code','')))>100
    or (nullif(trim(coalesce(customer->>'customer_code','')),'') is null and (
      length(trim(coalesce(customer->>'customer_name','')))<2
      or length(trim(coalesce(customer->>'apartment_number','')))<1
      or length(trim(coalesce(customer->>'apartment_block','')))<1
      or length(trim(coalesce(customer->>'customer_address','')))<3
      or length(trim(coalesce(customer->>'customer_phone','')))<5
    )) then raise exception 'Enter a customer code or complete all customer details' using errcode='22023'; end if;
$new$;
  replacement := replace(replacement, chr(13), '');
  if position(original in function_source)=0 then
    raise exception 'Could not locate create-task customer validation';
  end if;
  function_source := replace(function_source,original,replacement);

  original := $old$budget_limit,currency,assigned_hours,customer_name,apartment_number,apartment_block,
    customer_address,customer_phone,tags,created_by$old$;
  original := replace(original, chr(13), '');
  replacement := $new$budget_limit,currency,assigned_hours,customer_code,customer_name,apartment_number,apartment_block,
    customer_address,customer_phone,tags,created_by$new$;
  replacement := replace(replacement, chr(13), '');
  if position(original in function_source)=0 then
    raise exception 'Could not locate create-task customer columns';
  end if;
  function_source := replace(function_source,original,replacement);

  original := $old$trim(coalesce(customer->>'customer_name','')),nullif(trim(coalesce(customer->>'apartment_number','')),''),
    nullif(trim(coalesce(customer->>'apartment_block','')),''),nullif(trim(coalesce(customer->>'customer_address','')),''),
    nullif(trim(coalesce(customer->>'customer_phone','')),''),'{}',actor.id$old$;
  original := replace(original, chr(13), '');
  replacement := $new$nullif(trim(customer->>'customer_code'),''),
    case when nullif(trim(customer->>'customer_code'),'') is null then trim(coalesce(customer->>'customer_name','')) end,
    case when nullif(trim(customer->>'customer_code'),'') is null then nullif(trim(coalesce(customer->>'apartment_number','')),'') end,
    case when nullif(trim(customer->>'customer_code'),'') is null then nullif(trim(coalesce(customer->>'apartment_block','')),'') end,
    case when nullif(trim(customer->>'customer_code'),'') is null then nullif(trim(coalesce(customer->>'customer_address','')),'') end,
    case when nullif(trim(customer->>'customer_code'),'') is null then nullif(trim(coalesce(customer->>'customer_phone','')),'') end,
    '{}',actor.id$new$;
  replacement := replace(replacement, chr(13), '');
  if position(original in function_source)=0 then
    raise exception 'Could not locate create-task customer values';
  end if;
  function_source := replace(function_source,original,replacement);
  execute function_source;
end
$migration$;

do $migration$
declare
  function_source text;
  original text;
  replacement text;
begin
  function_source := pg_get_functiondef(
    'public.update_cleaning_task(uuid,integer,text,text,text,public.task_priority,date,date,numeric,uuid[],jsonb,jsonb,jsonb,numeric,text)'::regprocedure
  );
  function_source := replace(function_source, chr(13), '');

  original := $old$
  if jsonb_typeof(customer) is distinct from 'object'
    or length(trim(coalesce(customer->>'customer_name','')))<2
    or length(trim(coalesce(customer->>'apartment_number','')))<1
    or length(trim(coalesce(customer->>'apartment_block','')))<1
    or length(trim(coalesce(customer->>'customer_address','')))<3
    or length(trim(coalesce(customer->>'customer_phone','')))<5 then
    raise exception 'Complete all customer details' using errcode='22023';
  end if;
$old$;
  original := replace(original, chr(13), '');
  replacement := $new$
  if jsonb_typeof(customer) is distinct from 'object'
    or length(trim(coalesce(customer->>'customer_code','')))>100
    or (nullif(trim(coalesce(customer->>'customer_code','')),'') is null and (
      length(trim(coalesce(customer->>'customer_name','')))<2
      or length(trim(coalesce(customer->>'apartment_number','')))<1
      or length(trim(coalesce(customer->>'apartment_block','')))<1
      or length(trim(coalesce(customer->>'customer_address','')))<3
      or length(trim(coalesce(customer->>'customer_phone','')))<5
    )) then
    raise exception 'Enter a customer code or complete all customer details' using errcode='22023';
  end if;
$new$;
  replacement := replace(replacement, chr(13), '');
  if position(original in function_source)=0 then
    raise exception 'Could not locate update-task customer validation';
  end if;
  function_source := replace(function_source,original,replacement);

  original := $old$
  if task_row.customer_name is distinct from trim(customer->>'customer_name')
    or task_row.apartment_number is distinct from nullif(trim(customer->>'apartment_number'),'')
    or task_row.apartment_block is distinct from nullif(trim(customer->>'apartment_block'),'')
    or task_row.customer_address is distinct from nullif(trim(customer->>'customer_address'),'')
    or task_row.customer_phone is distinct from nullif(trim(customer->>'customer_phone'),'') then
    changed_fields:=array_append(changed_fields,'customer');
  end if;
$old$;
  original := replace(original, chr(13), '');
  replacement := $new$
  if task_row.customer_code is distinct from nullif(trim(customer->>'customer_code'),'')
    or task_row.customer_name is distinct from nullif(trim(customer->>'customer_name'),'')
    or task_row.apartment_number is distinct from nullif(trim(customer->>'apartment_number'),'')
    or task_row.apartment_block is distinct from nullif(trim(customer->>'apartment_block'),'')
    or task_row.customer_address is distinct from nullif(trim(customer->>'customer_address'),'')
    or task_row.customer_phone is distinct from nullif(trim(customer->>'customer_phone'),'') then
    changed_fields:=array_append(changed_fields,'customer');
  end if;
$new$;
  replacement := replace(replacement, chr(13), '');
  if position(original in function_source)=0 then
    raise exception 'Could not locate update-task customer change detection';
  end if;
  function_source := replace(function_source,original,replacement);

  original := $old$
    customer_name=trim(customer->>'customer_name'),
    apartment_number=nullif(trim(customer->>'apartment_number'),''),
    apartment_block=nullif(trim(customer->>'apartment_block'),''),
    customer_address=nullif(trim(customer->>'customer_address'),''),
    customer_phone=nullif(trim(customer->>'customer_phone'),''),
$old$;
  original := replace(original, chr(13), '');
  replacement := $new$
    customer_code=nullif(trim(customer->>'customer_code'),''),
    customer_name=nullif(trim(customer->>'customer_name'),''),
    apartment_number=nullif(trim(customer->>'apartment_number'),''),
    apartment_block=nullif(trim(customer->>'apartment_block'),''),
    customer_address=nullif(trim(customer->>'customer_address'),''),
    customer_phone=nullif(trim(customer->>'customer_phone'),''),
$new$;
  replacement := replace(replacement, chr(13), '');
  if position(original in function_source)=0 then
    raise exception 'Could not locate update-task customer update';
  end if;
  function_source := replace(function_source,original,replacement);
  execute function_source;
end
$migration$;

do $migration$
declare
  function_source text;
  original text;
  replacement text;
begin
  function_source := pg_get_functiondef(
    'public.finalize_cleaning_task(uuid,uuid[])'::regprocedure
  );
  function_source := replace(function_source, chr(13), '');

  original := $old$
  if length(trim(coalesce(task_row.customer_name,'')))<2 or length(trim(coalesce(task_row.apartment_number,'')))<1
    or length(trim(coalesce(task_row.apartment_block,'')))<1 or length(trim(coalesce(task_row.customer_address,'')))<3
    or length(trim(coalesce(task_row.customer_phone,'')))<5
    or coalesce(array_length(assignee_ids,1),0)<1 then
    raise exception 'Complete customer details and select at least one worker before finalizing' using errcode='22023';
  end if;
$old$;
  original := replace(original, chr(13), '');
  replacement := $new$
  if (nullif(trim(task_row.customer_code),'') is null and (
      length(trim(coalesce(task_row.customer_name,'')))<2
      or length(trim(coalesce(task_row.apartment_number,'')))<1
      or length(trim(coalesce(task_row.apartment_block,'')))<1
      or length(trim(coalesce(task_row.customer_address,'')))<3
      or length(trim(coalesce(task_row.customer_phone,'')))<5
    )) or length(trim(coalesce(task_row.customer_code,'')))>100
    or coalesce(array_length(assignee_ids,1),0)<1 then
    raise exception 'Complete customer details and select at least one worker before finalizing' using errcode='22023';
  end if;
$new$;
  replacement := replace(replacement, chr(13), '');
  if position(original in function_source)=0 then
    raise exception 'Could not locate draft-finalization customer validation';
  end if;
  function_source := replace(function_source,original,replacement);
  execute function_source;
end
$migration$;
