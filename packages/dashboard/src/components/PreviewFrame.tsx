type Props = {
  slug: string;
};

export default function PreviewFrame({ slug }: Props) {
  const previewUrl = `/project/${slug}`;

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 bg-gray-50 border-b border-gray-200">
        <span className="text-xs text-gray-500 font-mono truncate">
          undraft.page/project/{slug}
        </span>
        <div className="flex gap-2">
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener"
            className="text-xs text-indigo-500 hover:underline"
          >
            Open &#8599;
          </a>
        </div>
      </div>

      <iframe
        src={previewUrl}
        className="w-full h-[500px] border-0"
        title="Project Preview"
        sandbox="allow-scripts allow-same-origin"
      />
    </div>
  );
}
