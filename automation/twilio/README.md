# Twilio `(315)` Call Tracking & Voicemail Setup

Follow these steps to wire the Syracuse `(315)` dispatch line before launching `syracusehydrovac.com`:

1. **Provision a Local `(315)` Number:**
   - Buy a voice-enabled `(315)` number in Twilio (Syracuse / Onondaga County rate center).
   - This stack sends no SMS, so A2P 10DLC registration is not needed. Twilio [forbids third-party lead generation messaging](https://help.twilio.com/articles/360045004974), so get its written approval before adding texts.
2. **Create a TwiML Bin (Voice Forward + Recording):**
   - Paste [voice-forward.twiml.xml](./voice-forward.twiml.xml) into a Twilio TwiML Bin.
   - `callerId` is left out on purpose, so the phone that rings shows the customer's number. To show your Twilio number instead, add `callerId="+1315..."` to `<Dial>`.
   - Replace `<Number>+1315XXXXXXX</Number>` with your intake line or the active 14-day exclusive trial operator's dispatch number.
   - Replace `action="https://your-n8n-host.example.com/webhook/syracuse-hydrovac-missed-call"` with your live n8n missed-call webhook URL.
   - Keep the `<Say>` recording notice ahead of `<Dial>`. Operators do not hear it, so get their agreement to being recorded in writing.
   - Keep `timeout` shorter than the operator's own voicemail pickup. If their voicemail answers first, Twilio counts the call as answered and no missed-call alert is sent.
3. **Attach TwiML Bin to the `(315)` Number:**
   - In Twilio Console → **Phone Numbers → Manage → Active numbers → (315) number**:
     - **A call comes in:** TwiML Bin → select your forwarding bin.
     - **Messaging:** Leave unconfigured.
4. **Test a Missed Call:**
   - Call the number and let it ring out. You should hear the voicemail prompt and get an ntfy alert, then a second alert after you leave a message.
   - Twilio recording links require a login, so voicemail links in alerts ask for a Twilio API key SID and secret. You can also listen in the Console.
5. **Update `.env` on the Website:**
   - Set `PUBLIC_DISPATCH_PHONE_DISPLAY` and `PUBLIC_DISPATCH_PHONE_E164` in `.env` and redeploy.
