# Twilio `(315)` Call Tracking & Missed-Call SMS Setup

Follow these steps to wire the Syracuse `(315)` dispatch line before launching `syracusehydrovac.com`:

1. **Provision a Local `(315)` Number:**
   - Buy a Voice + SMS enabled `(315)` number in Twilio (Syracuse / Onondaga County rate center).
   - Register your A2P 10DLC campaign if sending automated US SMS alerts/text-backs. Describe the opt-in as the optional checkbox on `/dispatch/` and the text-back to missed callers, and link `/privacy/`.
   - Twilio [forbids third-party lead generation messaging](https://help.twilio.com/articles/360045004974). Ask Twilio whether this lead-routing model is allowed before relying on SMS.
2. **Create a TwiML Bin (Voice Forward + Recording):**
   - Paste [voice-forward.twiml.xml](./voice-forward.twiml.xml) into a Twilio TwiML Bin.
   - Set `callerId` to your Twilio `(315)` number (or omit to pass through caller ID depending on carrier verification).
   - Replace `<Number>+1315XXXXXXX</Number>` with your intake line or the active 14-day exclusive trial operator's dispatch number.
   - Replace `action="https://your-n8n-host.example.com/webhook/syracuse-hydrovac-missed-call"` with your live n8n missed-call webhook URL.
   - Keep the `<Say>` recording notice ahead of `<Dial>`. Operators do not hear it, so get their agreement to being recorded in writing.
3. **Attach TwiML Bin to the `(315)` Number:**
   - In Twilio Console → **Phone Numbers → Manage → Active numbers → (315) number**:
     - **A call comes in:** TwiML Bin → select your forwarding bin.
     - **Messaging:** Point inbound SMS replies to an n8n SMS relay or forward straight to your mobile so contractor text replies to the missed-call check-in are answered fast.
4. **Update `.env` on the Website:**
   - Set `PUBLIC_DISPATCH_PHONE_DISPLAY` and `PUBLIC_DISPATCH_PHONE_E164` in `.env` and redeploy.
