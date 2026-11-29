-- Retire the fictional persona simulator and remove its isolated draft storage.
-- Normal workspace chat messages in public.messages are not affected.
drop table if exists public.agent_simulation_messages;
drop table if exists public.agent_simulation_batches;
