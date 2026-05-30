# EPUB Package Converter

A simple, browser-based tool to convert Apple Books EPUB packages (folders) back into regular, standard-compliant `.epub` files.

## Features

- **Privacy First:** All processing happens in your browser. No files are ever uploaded.
- **Clean Conversion:** Automatically removes Apple-specific metadata (`iTunesMetadata.plist`) and system files (`.DS_Store`).
- **Spec Compliant:** Ensures the `mimetype` file is the first entry and uncompressed, as required by the EPUB specification.
- **Modern UI:** Clean, Apple-inspired interface.

## How to Use

1. **Locate your EPUB Package:** When you drag a book out of Apple Books on macOS, it often appears as a folder (an EPUB package).
2. **Select Folder:** Click the "Select EPUB Package Folder" button and select that folder.
3. **Download:** Once processed, click "Download EPUB" to save your standard `.epub` file.

## Deployment

To deploy this to your own GitHub Pages:

1. Initialize a git repository:
   ```bash
   git init
   git remote add origin <your-repo-url>
   ```
2. Deploy:
   ```bash
   npm run deploy
   ```

## Tech Stack

- React + Vite
- TypeScript
- [JSZip](https://stuk.github.io/jszip/) for in-browser file compression.
