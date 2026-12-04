# abgen: Arbeitsblätter als `.ablatt` bauen – Anleitung für KI-Assistenten

Gerüst; der vollständige Text folgt.

```json ablatt-beispiel
{
  "schemaVersion": 4,
  "id": "blatt-1",
  "meta": {
    "title": "Die Ameise",
    "tags": [],
    "authorId": "ki",
    "createdAt": "2026-12-04T08:00:00.000Z",
    "updatedAt": "2026-12-04T08:00:00.000Z"
  },
  "setup": {
    "output": "paper",
    "size": { "width": 210, "height": 297 },
    "orientation": "portrait",
    "margins": { "top": 15, "right": 15, "bottom": 15, "left": 15 },
    "duplex": false,
    "lineWeight": 1,
    "solutionColor": "solution",
    "placeValueColors": null,
    "locale": "de-DE",
    "handDrawn": false,
    "taskStyle": "friendly",
    "grid": { "step": 5, "visible": false }
  },
  "styles": {
    "defaultFont": { "family": "playwrite-de-grund" },
    "defaultFontSize": 16,
    "textColor": "#1a1a1a"
  },
  "pages": [
    {
      "id": "seite-1",
      "items": [
        {
          "id": "lesetext",
          "type": "text",
          "x": 15,
          "y": 30,
          "width": 180,
          "height": 40,
          "rotation": 0,
          "locked": false,
          "content": {
            "type": "doc",
            "content": [
              {
                "type": "paragraph",
                "content": [{ "type": "text", "text": "Die Ameise trägt ein Blatt nach Hause." }]
              }
            ]
          },
          "effects": [{ "type": "syllableColors", "palette": ["#c0392b", "#1f5fbf"] }]
        },
        {
          "id": "rechnen",
          "type": "task",
          "x": 15,
          "y": 80,
          "width": 180,
          "height": 60,
          "rotation": 0,
          "locked": false,
          "kind": "operations",
          "mode": "generated",
          "config": {
            "range": { "min": 0, "max": 20 },
            "taskType": "result",
            "operations": ["add"]
          },
          "generator": { "version": "operations@1.0.0", "reseed": 0 },
          "resolved": []
        }
      ]
    }
  ],
  "seed": 4711,
  "language": { "syllableOverrides": {} }
}
```
