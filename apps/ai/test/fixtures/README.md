# Test photos

`overlay-selfie.jpg` is a made-up stand-in for a real AfterH profile photo (Dec 2026): a phone number and
"text me if your DTF" written in green across a selfie at an angle, cut off at the edge. The number uses
555-01xx, the range reserved for fiction; the real member's number is not stored anywhere in this repo.

The unit tests use fake engines, so they never read this photo's text. To try the real Azure reader after
a deploy, post it to WhatBox AI (dev) with a caller key and check that `contact.kinds` has `phone` and
`sexualText.labels` has `DTF`:

    curl -s -H "Authorization: Bearer $KEY" -H 'Content-Type: image/jpeg' \
      --data-binary @apps/ai/test/fixtures/overlay-selfie.jpg "$AI_URL/v1/photos/check?checks=adult,contact"
