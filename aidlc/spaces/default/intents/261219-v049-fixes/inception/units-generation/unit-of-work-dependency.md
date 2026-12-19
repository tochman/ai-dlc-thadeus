# Unit dependencies: v0.4.9 fixes

- U3 `u3-astrometrics` depends on U1 `u1-free-membership`: FR3.5 reads free-session touched files, rebuilt ones included, from index version 4.
- U3 depends on U2 `u2-free-flight-view`: its screenshots use U2's Playwright screenshot setup and npm script.
- U1 and U2 have no edge between them and may be built in either order or at the same time.

```yaml
units:
  - name: u1-free-membership
    kind: library
    depends_on: []
  - name: u2-free-flight-view
    kind: ui
    depends_on: []
  - name: u3-astrometrics
    kind: ui
    depends_on: [u1-free-membership, u2-free-flight-view]
```

## Integration points

| From | To | What crosses |
|---|---|---|
| U1 | U2 | `freeflight:list` / detail data: entries with turns, files, commits, cost and framework links (shape owned by U1) |
| U1 | U3 | touched files of free sessions from the index, read by `pulse:list` |
| U2 | U3 | screenshot setup and npm script |

## Parallel development

U1 and U2 are independent. U3 waits for both.
