"use client";

import { useState, useRef } from "react";

interface FileStatus {
  file: File;
  status: string;
  taskId?: number;
}

export default function Home() {
  const [isDragging, setIsDragging] = useState(false);
  const [files, setFiles] = useState<FileStatus[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const addFiles = (newFiles: FileList | null) => {
    if (newFiles && newFiles.length > 0) {
      const newFileStatuses: FileStatus[] = Array.from(newFiles).map((file) => ({
        file,
        status: "idle",
      }));
      setFiles((prev) => [...prev, ...newFileStatuses]);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    addFiles(e.dataTransfer.files);
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    addFiles(e.target.files);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const pollTask = async (taskId: number, index: number) => {
    const checkStatus = async () => {
      try {
        const res = await fetch(`/api/upload?id=${taskId}`);
        
        if (res.status === 200) {
          const contentType = res.headers.get("content-type");
          if (contentType && contentType.includes("image/gif")) {
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            
            const contentDisposition = res.headers.get("Content-Disposition");
            let filename = "converted.gif";
            if (contentDisposition) {
                const match = contentDisposition.match(/filename="?([^"]+)"?/);
                if (match && match[1]) {
                    filename = match[1];
                }
            }
            
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            a.remove();

            setFiles((prev) =>
              prev.map((f, i) => (i === index ? { ...f, status: "completed" } : f))
            );
            return;
          }

          const text = await res.text();
          if (text === "PENDING" || text === "IN QUEUE" || text === "PROCESSING") {
            setFiles((prev) =>
              prev.map((f, i) => (i === index ? { ...f, status: text.toLowerCase() } : f))
            );
            setTimeout(checkStatus, 1000);
          } else {
            throw new Error("Unexpected response: " + text);
          }
        } else if (res.status === 500) {
             throw new Error("Task failed");
        } else {
             throw new Error("Task not found or error");
        }
      } catch (e) {
        console.error(e);
        setFiles((prev) =>
          prev.map((f, i) => (i === index ? { ...f, status: "error" } : f))
        );
      }
    };
    checkStatus();
  };

  const processFile = async (index: number) => {
    const fileStatus = files[index];
    if (fileStatus.status !== "idle" && fileStatus.status !== "error") return;

    setFiles((prev) =>
      prev.map((f, i) => (i === index ? { ...f, status: "uploading" } : f))
    );

    const formData = new FormData();
    formData.append("file", fileStatus.file);

    try {
      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!uploadRes.ok) throw new Error("Upload failed");

      const taskId = parseInt(await uploadRes.text(), 10);

      setFiles((prev) =>
        prev.map((f, i) => (i === index ? { ...f, status: "in queue", taskId } : f))
      );

      pollTask(taskId, index);
    } catch (error) {
      console.error(error);
      setFiles((prev) =>
        prev.map((f, i) => (i === index ? { ...f, status: "error" } : f))
      );
    }
  };

  const handleConvertAll = () => {
    files.forEach((_, index) => {
        if (files[index].status === 'idle' || files[index].status === 'error') {
            processFile(index);
        }
    });
  };

  const removeFile = (index: number, e: React.MouseEvent) => {
      e.stopPropagation();
      setFiles(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex min-h-screen w-full max-w-3xl flex-col items-center py-16 px-16 bg-white dark:bg-black sm:items-start">
        <h1 className="text-5xl font-extrabold text-zinc-900 dark:text-white sm:text-6xl">
          Welcome to <span className="text-blue-600">No AI Edits</span>
        </h1>
        <h3 className="mt-4 text-2xl text-zinc-700 dark:text-zinc-300 sm:text-3xl">
          Convert your images to GIFs to remove the "Edit Image" button on Twitter.
        </h3>
        <h3 className="text-md text-zinc-500 dark:text-zinc-400">Made by <a href="https://quadvision.eu" target="_blank" rel="noopener noreferrer" className="text-blue-200 underline">quadVision</a></h3>
        <h2 className="text-lg text-zinc-200 dark:text-zinc-100">Browser extension version is now available!</h2>
        <h3 className="text-zinc-500 dark:text-zinc-400">- <a href="https://github.com/quadriVision/noaiedits-extension" className="text-blue-200 underline">Manual installation</a></h3>
        <h3 className="text-zinc-500 dark:text-zinc-400">- <a href="https://chromewebstore.google.com/detail/no-ai-edits/ijgfekaofeeikdmmmpobhfmpmmdgfphe" className="text-blue-200 underline">Google Web Store</a></h3>
        <h3 className="text-zinc-500 dark:text-zinc-400">- Firefox Add-ons (Soon)</h3>
        <div
          className={`mt-4 flex min-h-64 w-full max-w-2xl cursor-pointer flex-col items-center justify-center rounded-lg border-4 border-dashed text-center transition-colors ${
            isDragging
              ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
              : "border-zinc-300 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={handleClick}
        >
          {files.length > 0 ? (
            <div className="flex w-full flex-col gap-2 p-4">
              {files.map((f, i) => (
                <div key={i} className="flex w-full items-center justify-between rounded bg-white p-2 shadow-sm dark:bg-zinc-800">
                  <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100 max-w-50">
                    {f.file.name}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold ${
                        f.status === 'completed' ? 'text-green-600' :
                        f.status === 'error' ? 'text-red-600' :
                        f.status === 'processing' ? 'text-blue-600' :
                        f.status === 'uploading' ? 'text-yellow-600' :
                        f.status === 'in queue' ? 'text-purple-600' :
                        'text-zinc-500'
                    }`}>
                        {f.status.toUpperCase()}
                    </span>
                    {f.status === 'idle' || f.status === 'error' ? (
                        <button 
                            onClick={(e) => removeFile(i, e)}
                            className="text-zinc-400 hover:text-red-500"
                        >
                            ✕
                        </button>
                    ) : null}
                  </div>
                </div>
              ))}
              <div className="mt-4 flex justify-center gap-4">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleConvertAll();
                    }}
                    className="rounded-full bg-blue-600 px-6 py-2 font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    Convert All
                  </button>
                  <button
                    onClick={(e) => {
                        e.stopPropagation();
                        setFiles([]);
                    }}
                    className="rounded-full bg-zinc-200 px-6 py-2 font-semibold text-zinc-700 transition-colors hover:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-300"
                  >
                    Clear All
                  </button>
              </div>
            </div>
          ) : (
            <div className="p-8">
                <p className="text-lg">Drag and drop image files here, or click to select.</p>
                <p className="text-sm text-zinc-400 mt-2">Supports multiple files</p>
            </div>
          )}
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            onChange={handleFileChange}
            accept="image/*"
            multiple
          />
        </div>
        <div>

          
        </div>
        <h2 className="mt-4 text-xl font-bold text-pink-300">If you want to support me, then please check out my project <a href="https://makesocialbots.com" className="text-pink-400 underline" target="_blank" rel="noopener noreferrer">MakeSocialBots.com</a>. Subscribing to its Premium plan ($3/month) helps me keep the servers alive &lt;3</h2>
        <h2 className="text-2xl font-bold mt-4">FAQ</h2>
        <div className="mt-4 max-w-2xl space-y-4 text-zinc-700 dark:text-zinc-300">
            <div>
                <h4 className="font-semibold">Why convert images to GIFs?</h4>
                <p>Twitter just released a new update that encourages users to edit your images using Grok with a button. Converting to GIF removes this option.</p>
            </div>
            <div>
                <h4 className="font-semibold">What image formats are supported?</h4>
                <p>JPG, JPEG, WEBP, PNG</p>
            </div>
            <div>
                <h4 className="font-semibold">The output has a smaller resolution, why?</h4>
                <p>Sadly the Twitter API only allows a maximum resolution of 1280x1080 or 1080x1280 for GIFs so your images had to be downscaled.</p>
            </div>
            <div>
                <h4 className="font-semibold">Will this have an impact on the quality?</h4>
                <p>Very minimal, it's mainly only noticable on extremely detailed artworks</p>
            </div>
            <div>
                <h4 className="font-semibold">How long will you store my images?</h4>
                <p>0 seconds. Well, technically I have to store them for a few seconds till it gets converted but after that, both the image and the GIF gets deleted. That's why there's no seperate "Download" button.</p>
            </div>
            <div>
                <h4 className="font-semibold">How do I remove the "Edit Image" button on my existing Twitter posts?</h4>
                <p>You can't, this tool is designed to prevent that button from appearing on new uploads only.</p>
            </div>
            <div>
                <h4 className="font-semibold">How can I hide the "Edit Image" button on Twitter?</h4>
                <p>If you have uBlock Origin installed, then you can add this custom filter:</p>
                <p className="p-2 bg-gray-900 border border-gray-800 rounded">x.com##a[href^="/i/imagine?postId="]:not(:matches-attr(role="menuitem")):upward(2)</p>
            </div>
            <div>
                <h4 className="font-semibold">Will this prevent my image from being edited by AI?</h4>
                <p>Sadly no, anyone can take a screenshot of your image and edit it with AI.</p>
            </div>
            <div>
                <h4 className="font-semibold">Will this prevent my image from getting trained on?</h4>
                <p>Maybe? I don't know if AI companies train their models on GIFs despite most of them being low quality.</p>
            </div>
        </div>
        <h4 className="text-zinc-500 dark:text-zinc-400 mt-4">Source codes are now available for:</h4>
        <h4 className="text-zinc-500 dark:text-zinc-400">- <a href="https://github.com/quadriVision/noaiedits" className="text-blue-200 underline">This website</a></h4>
        <h4 className="text-zinc-500 dark:text-zinc-400">- <a href="https://github.com/quadriVision/noaiedits-extension" className="text-blue-200 underline">Browser extension</a></h4>
        <h4 className="text-zinc-500 dark:text-zinc-400">- <a href="https://github.com/quadriVision/gifski" className="text-blue-200 underline">Modified gif.ski program</a></h4>
        <h6 className="mt-2 text-pink-200">Made with <a className="underline" href="https://ffmpeg.org" target="_blank" rel="noopener noreferrer">FFmpeg</a> and <a className="underline" href="https://gif.ski" target="_blank" rel="noopener noreferrer">gif.ski</a></h6>
        <h6 className="text-xs underline text-blue-500 dark:text-blue-400 mt-8"><a href="https://quadvision.eu/privacypolicyfornoaiedits.html">Privacy Policy (bc I needed this for the extensions lol)</a></h6>
      </main>
    </div>
  );
}
