import Editor, { EditorProps, Monaco } from "@monaco-editor/react";
import { editor } from "monaco-editor/esm/vs/editor/editor.api";
import React, { useRef } from "react";

const INIT_SCHEMA = {};

interface JsonEditorProps extends EditorProps {
  onEditorMount?: (editor: editor.IStandaloneCodeEditor, monaco: Monaco) => void;
  handleChange?: (value?: string, event?: editor.IModelContentChangedEvent) => void;
}

const JsonEditor = ({ onEditorMount, value, handleChange, height, defaultValue }: JsonEditorProps) => {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);

  const handleEditorDidMount = (editor: editor.IStandaloneCodeEditor, monaco: Monaco) => {
    editorRef.current = editor;
    if (onEditorMount) {
      onEditorMount(editor, monaco);
    }
  };

  return (
    <Editor
      onMount={handleEditorDidMount}
      height={height || "100vh"}
      defaultLanguage="javascript"
      defaultValue={defaultValue || JSON.stringify(INIT_SCHEMA, null, 2)}
      value={value}
      onChange={handleChange}
      theme="vs-dark"
      options={{
        formatOnPaste: false, // 允许在粘贴时自动格式化代码
        formatOnType: false, // 允许在输入时自动格式化代码
        tabSize: 4, // 设置制表符的宽度为2个空格
        // fontSize: 14,
        // 换行
        wordWrap: "on", // 允许长行文本在编辑器中换行显示，避免水平滚动条
        automaticLayout: true, // 此属性设定后，编辑器会自动调整其布局以适应容器的大小变化。
        minimap: { enabled: true }, // 用于控制编辑器旁边是否显示一个小型的地图（Minimap），它提供了整个文档的概览，帮助用户快速定位代码位置。
        scrollBeyondLastLine: true, // 编辑器默认允许用户滚动到文档的最后一行之后，这个空白区域没有实际内容，只是一个视觉效果。当你将此选项设置为false时，用户滚动到底部时会被限制在文档的最后一行，无法继续滚动到没有内容的区域，这有时可以改善用户体验，特别是在文档较短时
      }}
    />
  );
};

export default JsonEditor;
