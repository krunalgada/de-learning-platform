# SwiftShip copy method choice

## Rate cards and fuel surcharges: pipeline Copy activity

- The files are small, land on a regular basis and need no reshaping, only a copy into bronze tables.
- A pipeline gives a run history and row counts, which I use to check the load.

## Methods I did not pick

- Shortcut: it only points at the files, it does not make a table I own.
- Notebook: works, but it is more work than a plain copy needs.
- Dataflow Gen2: good when the data needs reshaping with a visual editor, which these files do not.
- Mirroring: copies a database, and these are files.

## How I checked

I counted the rows in the source files and compared them with the rows of each bronze table.
