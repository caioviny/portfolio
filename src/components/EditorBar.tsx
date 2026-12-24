/** Barra de janela de editor de código: três bolinhas, nome do arquivo e um conteúdo opcional à direita. */
export default function EditorBar({ file, right, dark = false }: {
  file: string
  right?: React.ReactNode
  dark?: boolean
}) {
  return (
    <div className={`editor-bar${dark ? ' on-dark' : ''}`}>
      <span className="editor-dots" aria-hidden="true"><i /><i /><i /></span>
      <span className="editor-file">{file}</span>
      {right && <span className="editor-right">{right}</span>}
    </div>
  )
}
