# What files cost

| File | Credits |
| --- | --- |
| Text PDF or Office file | 1 per 10 pages |
| Pages that need text recognition (scans) | 1 per page |
| Image | 2 |
| Audio or video | 1 per minute |
| Describing what is in a video | 2 extra per minute |

Audio is transcribed with a fast Whisper model. If that model is unavailable and webcrawl falls back to a slower provider, transcription costs 4 credits per minute; the response's `metadata.parse.transcriptProvider` shows which one ran. Captions you supply are never charged per minute.

Webcrawl works out what a file needs and charges for that. You never pay for recognition on a PDF that already has selectable text.

You can see the cost of each request in the `credits` part of the response, and in your [usage](../07-account-and-billing/credits-and-usage.md).
