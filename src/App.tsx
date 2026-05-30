import React, { useState, useRef } from 'react';
import JSZip from 'jszip';
import './App.css';

interface FileInfo {
  file: File;
  relativePath: string;
}

const App: React.FC = () => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFiles = async (fileInfos: FileInfo[]) => {
    if (!fileInfos || fileInfos.length === 0) return;

    setIsProcessing(true);
    setError(null);
    setResultBlob(null);

    try {
      console.log('Processing files:', fileInfos.length);
      const zip = new JSZip();
      
      // Filter out system files first
      const validFiles = fileInfos.filter(info => {
        const path = info.relativePath;
        const isSystem = path.includes('.DS_Store') || path.includes('iTunesMetadata.plist');
        if (isSystem) console.log('Excluding system file:', path);
        return !isSystem;
      });

      console.log('Valid files count:', validFiles.length);
      if (validFiles.length === 0) {
        throw new Error('No valid files found in the selection.');
      }

      // Find the mimetype file to determine the root
      let mimetypeInfo: FileInfo | undefined;
      let rootPrefix = '';

      for (const info of validFiles) {
        const path = info.relativePath;
        if (path.toLowerCase() === 'mimetype' || path.toLowerCase().endsWith('/mimetype')) {
          mimetypeInfo = info;
          const lastSlashIndex = path.lastIndexOf('mimetype');
          rootPrefix = path.substring(0, lastSlashIndex);
          console.log('Found mimetype at:', path, 'Root prefix:', rootPrefix);
          break;
        }
      }

      if (!mimetypeInfo) {
        console.log('All paths found:', validFiles.map(f => f.relativePath));
        throw new Error('Could not find "mimetype" file. Please make sure you are selecting a valid EPUB package folder.');
      }

      // Determine the EPUB name
      let epubName = 'converted_book';
      const firstPath = mimetypeInfo.relativePath;
      const parts = firstPath.split('/');
      if (parts.length > 1) {
        epubName = parts[0].replace(/\.epub$/i, '');
      }
      setFileName(`${epubName}.epub`);

      // 2. Add mimetype first, uncompressed
      const mimetypeContent = await mimetypeInfo.file.arrayBuffer();
      zip.file('mimetype', mimetypeContent, { compression: 'STORE' });

      // 3. Add all other files
      for (const info of validFiles) {
        if (info === mimetypeInfo) continue;
        
        const path = info.relativePath;
        let relativePath = path;
        if (rootPrefix && path.startsWith(rootPrefix)) {
          relativePath = path.substring(rootPrefix.length);
        }
        
        if (relativePath.startsWith('/')) relativePath = relativePath.substring(1);

        const content = await info.file.arrayBuffer();
        zip.file(relativePath, content, { compression: 'DEFLATE' });
      }

      console.log('Generating ZIP...');
      const blob = await zip.generateAsync({
        type: 'blob',
        mimeType: 'application/epub+zip',
        compression: 'DEFLATE'
      });
      console.log('ZIP generated successfully');

      setResultBlob(blob);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'An unknown error occurred');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFolderSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      const files = Array.from(event.target.files);
      const fileInfos: FileInfo[] = files.map(f => ({
        file: f,
        relativePath: f.webkitRelativePath || f.name
      }));
      processFiles(fileInfos);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const items = e.dataTransfer.items;
    const dataTransferFiles = e.dataTransfer.files;
    
    console.log('Drop items:', items?.length, 'Files:', dataTransferFiles?.length);

    const fileInfos: FileInfo[] = [];

    // Helper to recursively read entries
    const readEntry = async (entry: any, path = '') => {
      if (entry.isFile) {
        const file = await new Promise<File>((resolve, reject) => entry.file(resolve, reject));
        fileInfos.push({
          file: file,
          relativePath: path + file.name
        });
      } else if (entry.isDirectory) {
        const reader = entry.createReader();
        const readEntries = async (): Promise<any[]> => {
          return new Promise((resolve, reject) => {
            reader.readEntries(resolve, reject);
          });
        };

        let entries = await readEntries();
        while (entries.length > 0) {
          for (const childEntry of entries) {
            await readEntry(childEntry, path + entry.name + '/');
          }
          entries = await readEntries();
        }
      }
    };

    if (items && items.length > 0) {
      const entryPromises = [];
      for (let i = 0; i < items.length; i++) {
        const entry = items[i].webkitGetAsEntry();
        if (entry) {
          console.log('Item', i, 'is entry:', entry.name, 'isDirectory:', entry.isDirectory);
          entryPromises.push(readEntry(entry));
        } else if (dataTransferFiles && dataTransferFiles[i]) {
          console.log('Item', i, 'fallback to file:', dataTransferFiles[i].name);
          fileInfos.push({
            file: dataTransferFiles[i],
            relativePath: dataTransferFiles[i].name
          });
        }
      }
      await Promise.all(entryPromises);
    } else if (dataTransferFiles && dataTransferFiles.length > 0) {
      console.log('Using dataTransfer.files fallback');
      for (let i = 0; i < dataTransferFiles.length; i++) {
        fileInfos.push({
          file: dataTransferFiles[i],
          relativePath: dataTransferFiles[i].name
        });
      }
    }

    console.log('Total files collected from drop:', fileInfos.length);
    if (fileInfos.length > 0) {
      processFiles(fileInfos);
    }
  };

  const downloadEpub = () => {
    if (!resultBlob) return;
    const url = URL.createObjectURL(resultBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container">
      <header>
        <h1>EPUB Package Converter</h1>
        <p>Convert Apple Books EPUB packages back to standard EPUB files.</p>
      </header>

      <main className={`card ${isDragging ? 'dragging' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="upload-section">
          <input
            type="file"
            // @ts-ignore - webkitdirectory is not in React types
            webkitdirectory=""
            directory=""
            multiple
            onChange={handleFolderSelect}
            ref={fileInputRef}
            style={{ display: 'none' }}
          />
          <button 
            className="primary-button" 
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessing}
          >
            {isProcessing ? 'Processing...' : 'Select EPUB Package Folder'}
          </button>
          <p className="hint">Or drag and drop the folder here.</p>
        </div>

        {error && <div className="error-message">{error}</div>}

        {resultBlob && (
          <div className="result-section">
            <div className="success-badge">Conversion Successful!</div>
            <p className="file-info">{fileName}</p>
            <button className="download-button" onClick={downloadEpub}>
              Download EPUB
            </button>
          </div>
        )}
      </main>

      <footer>
        <p>Your files are processed entirely in your browser. No data is uploaded to any server.</p>
      </footer>
    </div>
  );
};

export default App;
