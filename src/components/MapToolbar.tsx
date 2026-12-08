type Props = {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocate: () => void;
  onLayers: () => void;
  onReset: () => void;
  onFullscreen: () => void;
  layersOpen: boolean;
};

export function MapToolbar({
  onZoomIn,
  onZoomOut,
  onLocate,
  onLayers,
  onReset,
  onFullscreen,
  layersOpen,
}: Props) {
  const tools: {
    label: string;
    title: string;
    onClick: () => void;
    active?: boolean;
  }[] = [
    { label: '+', title: 'Zoom in', onClick: onZoomIn },
    { label: '−', title: 'Zoom out', onClick: onZoomOut },
    { label: '◎', title: 'Current location / selected parcel', onClick: onLocate },
    {
      label: '◫',
      title: 'Map layers',
      onClick: onLayers,
      active: layersOpen,
    },
    { label: '⤢', title: 'Full screen', onClick: onFullscreen },
    { label: '⌖', title: 'Reset map view', onClick: onReset },
  ];

  return (
    <div className="jm-toolbar" role="toolbar" aria-label="Map tools">
      {tools.map((t) => (
        <button
          key={t.title}
          type="button"
          className={`jm-tool ${t.active ? 'active' : ''}`}
          title={t.title}
          aria-label={t.title}
          onClick={t.onClick}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
