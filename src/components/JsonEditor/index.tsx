import Editor, { EditorProps, Monaco } from "@monaco-editor/react";
import { editor } from "monaco-editor/esm/vs/editor/editor.api";
import React, { useRef, useState, useEffect } from "react";
import { Select } from "@douyinfe/semi-ui";
import { SelectProps } from "@douyinfe/semi-ui/lib/es/select";

const INIT_SCHEMA = {};

interface JsonEditorProps extends EditorProps {
  onEditorMount?: (
    editor: editor.IStandaloneCodeEditor,
    monaco: Monaco
  ) => void;
  handleChange?: (
    value?: string,
    event?: editor.IModelContentChangedEvent
  ) => void;
  showLanguageSelector?: boolean;
  storageKey?: string; // 用于保存语言选择的localStorage key
}

const JsonEditor = ({
  onEditorMount,
  value,
  handleChange,
  height,
  defaultValue,
  showLanguageSelector = false,
  storageKey = "monaco_editor_language",
}: JsonEditorProps) => {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<SelectProps['value']>("javascript");
  const [availableLanguages, setAvailableLanguages] = useState<
    Array<{ value: string; label: string }>
  >([]);

  // 从localStorage恢复语言选择
  useEffect(() => {
    if (showLanguageSelector && storageKey) {
      const savedLanguage = localStorage.getItem(storageKey);
      if (savedLanguage) {
        setSelectedLanguage(savedLanguage);
      }
    }
  }, [showLanguageSelector, storageKey]);

  const handleEditorDidMount = (
    editor: editor.IStandaloneCodeEditor,
    monaco: Monaco
  ) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    if (showLanguageSelector) {
      // 获取所有可用的语言
      const languages = monaco.languages.getLanguages();
      const languageOptions = languages
        .map((lang) => ({
          value: lang.id,
          label: lang.aliases?.[0] || lang.id,
        }))
        .sort((a, b) => a.label.localeCompare(b.label));

      setAvailableLanguages(languageOptions);
    }

    if (onEditorMount) {
      onEditorMount(editor, monaco);
    }
  };

  const handleLanguageChange = (value: SelectProps['value']) => {
    setSelectedLanguage(value);

    // 保存到localStorage
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, value);
      } catch (error) {
        console.warn("Failed to save language preference:", error);
      }
    }

    // 更新编辑器语言
    if (editorRef.current && monacoRef.current) {
      const model = editorRef.current.getModel();
      if (model) {
        monacoRef.current.editor.setModelLanguage(model, value);
      }
    }
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: height || "100vh",
      }}
    >
      {showLanguageSelector && (
        <div
          style={{
            padding: "8px 12px",
            borderBottom: "1px solid #333",
            backgroundColor: "#1e1e1e",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <span
            style={{ color: "#cccccc", fontSize: "12px", minWidth: "40px" }}
          >
            语言:
          </span>
          <Select
            value={selectedLanguage}
            onChange={handleLanguageChange}
            style={{ minWidth: "150px" }}
            size="small"
            filter
            placeholder="选择编程语言"
            optionList={availableLanguages}
          />
        </div>
      )}
      <div style={{ flex: 1 }}>
        <Editor
          onMount={handleEditorDidMount}
          height="100%"
          defaultLanguage={selectedLanguage}
          language={selectedLanguage}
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
      </div>
    </div>
  );
};

export default JsonEditor;
