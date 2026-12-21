-- Live job feed schedule: marketplaces every 10 min, employer boards every 30 min.
select cron.unschedule(jobname) from cron.job where jobname in ('offerline-jobs-fast', 'offerline-jobs-ats');
select cron.schedule('offerline-jobs-fast', '*/10 * * * *',
  $$select net.http_post('https://cbbnclatyfjawkyrbjdh.supabase.co/functions/v1/ingest-jobs?group=fast', timeout_milliseconds => 120000)$$);
select cron.schedule('offerline-jobs-ats', '5,35 * * * *',
  $$select net.http_post('https://cbbnclatyfjawkyrbjdh.supabase.co/functions/v1/ingest-jobs?group=ats', timeout_milliseconds => 120000)$$);
