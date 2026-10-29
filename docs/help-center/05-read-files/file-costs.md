# What files cost

| File | Credits |
| --- | --- |
| Text PDF or Office file | 1 per 10 pages |
| Pages that need text recognition (scans) | 1 per page |
| Image | 2 |
| Audio or video | 2 per minute |
| Describing what is in a video | 2 extra per minute |

Audio is transcribed with a speech-to-text model and billed per started minute. The response's `metadata.parse.transcriptProvider` shows which model ran. If you supply captions, Webcrawl reads them instead and doesn't charge per minute.

Webcrawl works out what a file needs and charges for that. You never pay for recognition on a PDF that already has selectable text.

You can see the cost of each request in the `credits` part of the response, and in your [usage](../07-account-and-billing/credits-and-usage.md).
