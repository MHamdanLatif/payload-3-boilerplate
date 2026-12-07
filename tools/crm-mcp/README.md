# Lateef CRM in Claude Desktop

A read-only MCP server that lets Claude Desktop see lead outcomes from the CRM: what each lead became (Qualified, Site Visited, Closed Won, Not a Fit, Junk), why, and which Meta campaign, ad set and ad brought them in. Combined with the Meta Ads connector, Claude can judge ads by cost per *qualified* lead, not just cost per lead.

It calls `GET /api/crm/insights` on the live site. It cannot change anything, and it never receives names, phone numbers or emails.

## Tools

| Tool | What it returns |
| --- | --- |
| `crm_pipeline_summary` | Totals, by-project table, by-source tree (Meta: campaign > ad set > ad), status definitions, valid project keys |
| `crm_meta_ad_outcomes` | Per Meta ad: leads, qualified-or-beyond, count per status, reasons for every Not a Fit / Junk |
| `crm_list_leads` | Individual leads; `include_notes: true` adds sales notes with phone numbers masked |

All take `period` (`today`, `yesterday`, `7d`, `week`, `month`, `last-month`, `all`) or `from` / `to` (YYYY-MM-DD, Pakistan time), plus optional `project` and `channel`.

## Setup

1. **Make a token** (run once, keep the output private):

   ```sh
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

2. **Railway:** add the variable `CRM_INSIGHTS_TOKEN` with that value to the web service and redeploy. Until it is set the endpoint answers 404.

3. **Check it** (PowerShell):

   ```powershell
   curl.exe -s -H "Authorization: Bearer <token>" "https://lateefproperties.com/api/crm/insights?period=7d" | Select-Object -First 1
   ```

   You should get JSON starting with `{"generatedAt":...`. A wrong token gives `{"error":"Unauthorized"}`.

4. **Claude Desktop:** Settings → Developer → Edit Config opens `%APPDATA%\Claude\claude_desktop_config.json`. Add this under `mcpServers` (keep any servers already there):

   ```json
   {
     "mcpServers": {
       "lateef-crm": {
         "command": "node",
         "args": ["C:\\lateef-properties\\payload-3-boilerplate\\tools\\crm-mcp\\server.mjs"],
         "env": {
           "CRM_INSIGHTS_URL": "https://lateefproperties.com/api/crm/insights",
           "CRM_INSIGHTS_TOKEN": "<token>"
         }
       }
     }
   }
   ```

   Fully quit Claude Desktop (tray icon → Quit) and reopen it. `lateef-crm` should appear under the tools / connectors menu in a new chat. Logs are in `%APPDATA%\Claude\logs\mcp-server-lateef-crm.log`.

## Example prompts

- "Using the CRM and Meta Ads, compare last month's ads by cost per qualified lead. Which should I pause, and which should get more budget?"
- "Why are Tulip Comforts leads being marked Not a Fit? Read the notes and suggest targeting or form changes."
- "Which campaigns bring leads that open the brochure but never qualify?"

## Things to know

- Only the **current** status is stored, not when it changed, so recent leads that are still New or Contacted have not been judged yet.
- Brochure Not Opened and Engaged are set automatically, so they say little about lead quality.
- `crm_meta_ad_outcomes` counts Site visit Pending as qualified-or-beyond; the Reports page funnel (and `crm_pipeline_summary`) does not, because pending visits are reminders rather than confirmed outcomes.
- Rotate the token by changing it in Railway and in the Desktop config together.
