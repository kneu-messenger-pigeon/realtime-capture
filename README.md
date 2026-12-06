[![Release](https://github.com/kneu-messenger-pigeon/realtime-changes-event-sender/actions/workflows/release.yaml/badge.svg)](https://github.com/kneu-messenger-pigeon/realtime-changes-event-sender/actions/workflows/release.yaml)
[![codecov](https://codecov.io/gh/kneu-messenger-pigeon/realtime-capture/graph/badge.svg?token=3XFR44LX9B)](https://codecov.io/gh/kneu-messenger-pigeon/realtime-capture)

## Inject example
```javascript
document.head.append(
    Object.assign(
        document.createElement("script"),
        {
          src: "https://dekanat.pp.ua/prod/capture.js",
          defer: true,
        }
    )
);

```

one line: 
```javascript
document.head.append(Object.assign(document.createElement("script"),{src:"https://dekanat.pp.ua/prod/capture.js",defer:true}));
```

## What is sent
On each submit of the journal form (`#reg`) and on a click on the delete-lesson link, the script posts JSON to the Worker:
 - `hasChanges`: whether any visible field differs from the form as it was when the script set it up; always `true` when there is no such initial form (the delete-lesson link).
 - `form`: every field of the form, `name → value`, unchanged ones too.
 - `previousValues`: only the changed visible fields, `name → value when the form was set up` (`""` if the field was not in the form then). Hidden inputs are skipped. `{}` when nothing changed; no key at all when there is no initial form (the delete-lesson link), because then nothing is known.

The Worker sends to SQS `{timestamp, ip, referer, formHasChanges, form, formPreviousValues}`. `formPreviousValues` is there only when `previousValues` was an object of strings.

Trust rule: `previousValues` come from the browser and can be forged, so the consumer may use them only to decide how long to wait for the rest of a save, never as data: the stored and notified values always come from the Dekanat database.

## Quality and reliability assurance
Provided by:
 - [Healthcheck](https://healthchecks.io/) which periodically ping Dekanat system to ensure that injection script still installed
 - [realtime-capture-browser-integration-tests](https://github.com/kneu-messenger-pigeon/pigeon/tree/main/testing/realtime-capture-browser-integration-tests) - browser automatically based tests which ensure that injection script  wroks well and captrue events from Teacher (instructor) actions
