# Requirements Analysis Questions: US-0081

US-0081 already sets most of the behaviour. These two questions cover what it leaves open.

## Q1. [Developer] What happens the first time Free flight opens after the app starts?

A. It reads every journal file whole once, as the story allows, then reads only new bytes from then on. The summary is kept in memory only.
B. It also saves a small index on disk (each file's size and its summary), so that even the first open after a restart reads only new bytes. This is more code, and one more file under `.thadeus/`.
X. Other (please specify)

[Answer]: B

## Q2. [Product] What happens to the kept summaries when you close a project?

A. They are dropped, and the memory comes back. Opening the project again reads the journal once more.
B. They are kept until the app quits, so reopening a project is instant.
X. Other (please specify)

[Answer]: B
