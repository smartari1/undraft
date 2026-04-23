import { useRef, useState } from 'react';

type Props = {
  file: File | null;
  onFileSelect: (file: File | null) => void;
};

export default function UploadZone({ file, onFileSelect }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  function handleFile(f: File) {
    if (f.size > 50 * 1024 * 1024) {
      alert('File must be under 50MB');
      return;
    }
    onFileSelect(f);
  }

  return (
    <div
      className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
        dragOver
          ? 'border-indigo-400 bg-indigo-50'
          : file
            ? 'border-green-300 bg-green-50'
            : 'border-gray-300 hover:border-gray-400'
      }`}
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const f = e.dataTransfer.files[0];
        if (f) handleFile(f);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="*/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />

      {file ? (
        <div>
          <div className="text-green-600 text-2xl mb-2">&#10003;</div>
          <p className="font-medium text-gray-900">{file.name}</p>
          <p className="text-sm text-gray-500 mt-1">
            {(file.size / 1024).toFixed(0)} KB
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFileSelect(null);
            }}
            className="text-sm text-red-500 mt-2 hover:underline"
          >
            Remove
          </button>
        </div>
      ) : (
        <div>
          <div className="text-gray-400 text-3xl mb-2">&#128230;</div>
          <p className="text-gray-600 font-medium">
            Drop your file here or click to browse
          </p>
          <p className="text-sm text-gray-400 mt-1">
            ZIP, HTML, images, PDFs, code files &middot; Max 50MB
          </p>
        </div>
      )}
    </div>
  );
}
