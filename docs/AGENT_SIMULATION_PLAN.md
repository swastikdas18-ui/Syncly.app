# Syncly DevHub Multi-Agent Conversation Simulator

## Goal
Create a one-time, review-first demo conversation in the existing DevHub channels using eight clearly labelled simulated AI personas and 30 messages. The first batch discusses PatchPilot, a fictional open-source contributor onboarding and issue-triage tool. It is a product-design exercise, not a claim that a real project or real contributors already exist.

## Personas
| Agent | Simulated role | Contribution |
|---|---|---|
| Alex Rivera | Full-Stack Developer | Facilitates the idea and coordinates the MVP |
| Maya Chen | AI/ML Engineer | Proposes bounded, human-reviewed AI triage |
| Ryan Patel | Backend Engineer | Designs data model, APIs and tenant boundaries |
| Sophia Martinez | Product Designer | Maps contributor and maintainer journeys |
| Daniel Kim | Junior Developer | Asks beginner questions and tests clarity |
| Priya Nair | DevOps Engineer | Discusses CI, environments and operations |
| Omar Hassan | QA Engineer | Defines acceptance criteria and edge cases |
| Emma Wilson | Open-Source Maintainer | Grounds the discussion in maintainer needs |

Every rendered message carries a SIMULATION · AI AGENT label. These personas are not accounts and do not appear in auth.users, profiles, memberships, member counts or Realtime Presence.

## One-time run
1. Owner/admin creates a one-time batch for the verified active workspace.
2. The server validates every target channel belongs to that workspace.
3. The 30 messages are stored in dedicated simulation tables with status review. They are not inserted into public.messages and are invisible to normal channel readers.
4. The owner/admin reviews and edits each message in /agent-simulator.
5. Explicit approval changes the batch status to published. Channel message reads then include published simulation rows alongside real messages, with a simulation label.
6. Cancelling the batch leaves the live channel history untouched.

## Existing channels used
- #general — problem framing and initial idea discussion (8 messages)
- #project-collaboration — MVP scope, architecture and task planning (14 messages)
- #help-desk — technical questions and review (6 messages)
- #announcement — labelled demo summary (2 messages)

No channel is created or renamed.

## Data separation and safety
- Simulation data has dedicated agent_simulation_batches and agent_simulation_messages tables.
- Simulation tables have RLS enabled and no browser grants; trusted server routes use the service-role client after verifying Supabase identity and owner/admin membership in the active workspace.
- Real messages, profiles, memberships, user accounts, presence and notifications are not modified.
- Simulation rows have no user_id. The chat API synthesizes a clearly marked presentation-only author ID; it is never persisted as a real profile.
- Only published batches are merged into the normal channel message response.
- One-time mode has no timer, cron, loop or background job. Publishing is a deliberate user action.

## Review checklist
- Confirm the workspace is DevHub before creating the batch.
- Check each message's channel, agent identity and wording.
- Confirm the SIMULATION · AI AGENT marker is visible in chat after publishing.
- Verify the member count and online presence do not change.
- Confirm cancelling a batch leaves normal chat history unchanged.
