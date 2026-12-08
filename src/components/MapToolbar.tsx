import { useI18n } from '../lib/LanguageContext';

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
  const { t } = useI18n();

  const tools: {
    label: string;
    title: string;
    onClick: () => void;
    active?: boolean;
  }[] = [
    { label: '+', title: t('zoomIn'), onClick: onZoomIn },
    { label: '−', title: t('zoomOut'), onClick: onZoomOut },
    { label: '◎', title: t('locate'), onClick: onLocate },
    {
      label: '◫',
      title: t('mapLayers'),
      onClick: onLayers,
      active: layersOpen,
    },
    { label: '⤢', title: t('fullscreen'), onClick: onFullscreen },
    { label: '⌖', title: t('resetView'), onClick: onReset },
  ];

  return (
    <div className="jm-toolbar" role="toolbar" aria-label={t('mapLayers')}>
      {tools.map((tool) => (
        <button
          key={tool.title}
          type="button"
          className={`jm-tool ${tool.active ? 'active' : ''}`}
          title={tool.title}
          aria-label={tool.title}
          onClick={tool.onClick}
        >
          {tool.label}
        </button>
      ))}
    </div>
  );
}
