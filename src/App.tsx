import "./App.css";
import { bitable, IEventCbCtx } from "@lark-base-open/js-sdk";
import { Button, Checkbox, Toast } from "@douyinfe/semi-ui";
import { useState, useEffect, useRef } from "react";
import JsonEditor from "./components/JsonEditor";
import { Monaco } from "@monaco-editor/react";
import { editor } from "monaco-editor";

interface Selection {
  baseId: string | null;
  tableId: string | null;
  viewId: string | null;
  fieldId: string | null;
  recordId: string | null;
}

export default function App() {
  const [fieldId, setFieldId] = useState<string | undefined>(""); // 当前选中的fieldId
  const [recordId, setRecordId] = useState<string | undefined>(""); // 当前选中的recordId
  const [jsonData, setJsonData] = useState<Record<string, any>>({}); // 当前编辑的json数据
  const [isOnblurFormat, setIsOnblurFormat] = useState<boolean>(true); // 是否失焦时格式化
  const [isAutoSave, setIsAutoSave] = useState<boolean>(true); // 是否自动保存
  const [canSave, setCanSave] = useState(true); // 检查当前是否能保存

  const isOnblurFormatRef = useRef(true);
  const isAutoSaveRef = useRef(false);
  const isSwitchingFieldRef = useRef(false); // 标记是否正在切换字段
  const jsonEditorRef = useRef<editor.IStandaloneCodeEditor | null>(null);

  /**
   * 选区变化事件处理
   * @param event 选区变化事件
   */
  // callback: (e: IEventCbCtx<Selection>) => void
  const handleSelectionChange = async (event: IEventCbCtx<Selection>) => {
    const { fieldId, recordId } = event.data;
    if (!fieldId || !recordId) {
      return;
    }

    // 标记开始切换字段，临时禁用自动保存
    isSwitchingFieldRef.current = true;

    // 1. 获取当前活动表格
    const table = await bitable.base.getActiveTable();

    // 2. 通过fieldId和recordId获取具体cell的值
    const cellValue = await table.getCellString(fieldId, recordId);

    setFieldId(fieldId);
    setRecordId(recordId);

    try {
      const json = JSON.parse(cellValue);
      setJsonData(json);
      // !这边要用设置值的方式，不能用 value 属性，因为 value 属性是受控的，
      // !设置了 value 之后，编辑器会重新渲染，导致配置的失焦不格式化失效
      jsonEditorRef.current?.setValue(JSON.stringify(json, null, 2));
    } catch (error) {
      setJsonData({});
      jsonEditorRef.current?.setValue("{}");
    }

    // 切换完成后，重新启用自动保存
    setTimeout(() => {
      isSwitchingFieldRef.current = false;
    }, 100);
  };

  // 监听选区变化
  useEffect(() => {
    if (!bitable) return;

    const unsubscribe = bitable.base.onSelectionChange(handleSelectionChange);

    return () => {
      unsubscribe(); // 组件卸载时取消监听
    };
  }, [bitable, handleSelectionChange]);

  /**
   * 更新所选的单元格
   */
  const updateRecord = async () => {
    const table = await bitable.base.getActiveTable();

    if (!canSave) {
      return Toast.error("JSON格式错误，无法更新");
    }
    if (!fieldId || !recordId) {
      return Toast.error("请先选择一个单元格");
    }
    const res = await table.setCellValue(
      fieldId,
      recordId,
      JSON.stringify(jsonData, null, 2)
    );

    if (res) {
      Toast.success("更新成功");
    }
  };

  /**
   * 格式化json
   */
  const format = () => {
    if (jsonEditorRef?.current) {
      jsonEditorRef?.current
        ?.getAction?.("editor.action.formatDocument")
        ?.run();
    }
  };

  /**
   * 失焦事件处理
   */
  const handleBlur = () => {
    if (isOnblurFormatRef.current) {
      format();
    }
  };

  /**
   * JSON编辑器内容变化事件处理
   * @param value 编辑器内容
   * @param event 事件对象
   */
  const handleJsonEditChange = async (
    value: string = ""
    // event: editor.IModelContentChangedEvent
  ) => {
    // 判断是否是合法的json，是的话更新，不是的话不能保存
    try {
      const json = JSON.parse(value);
      setJsonData(json);
      setCanSave(true);

      // 自动保存逻辑 - 只有在不是切换字段的情况下才执行
      if (isAutoSaveRef.current && !isSwitchingFieldRef.current && fieldId && recordId) {
        const table = await bitable.base.getActiveTable();
        await table.setCellValue(
          fieldId,
          recordId,
          JSON.stringify(json, null, 2)
        );
      }
    } catch (e) {
      setCanSave(false);
    }
  };

  /**
   * 编辑器挂载事件处理
   * @param editor 编辑器实例
   * @param monaco Monaco实例
   */
  const handleEditorMount = (
    editor: editor.IStandaloneCodeEditor
    // monaco: Monaco
  ) => {
    jsonEditorRef.current = editor;
    // 监听失焦事件
    editor.onDidBlurEditorText(() => {
      handleBlur();
    });
  };

  /**
   * 同步 isOnblurFormatRef
   * !这边需要用 ref 来立即更新值，避免闭包问题
   */
  useEffect(() => {
    isOnblurFormatRef.current = isOnblurFormat;
  }, [isOnblurFormat]);

  /**
   * 同步 isAutoSaveRef
   * !这边需要用 ref 来立即更新值，避免闭包问题
   */
  useEffect(() => {
    isAutoSaveRef.current = isAutoSave;
  }, [isAutoSave]);

  const JumpToOfficialGroup = () => {
    window.open(
      "https://applink.feishu.cn/client/chat/chatter/add_by_link?link_token=954udc76-70e7-47c6-93eb-72da9f7f3b82",
      "_blank"
    );
  };

  return (
    <main className="main">
      <div
        style={{ marginBottom: "12px", display: "flex", alignItems: "center" }}
      >
        <Button theme="solid" onClick={() => updateRecord()}>
          更新到单元格
        </Button>
        <Button
          style={{ marginLeft: "8px" }}
          theme="solid"
          onClick={() => format()}
        >
          格式化
        </Button>

        {/* 群链接 */}
        <Button
          style={{ marginLeft: "auto" }}
          theme="borderless"
          onClick={JumpToOfficialGroup}
        >
          官方群
        </Button>
      </div>
      <div style={{ marginBottom: "12px" }}>
        <Checkbox
          style={{ marginLeft: "8px" }}
          checked={isOnblurFormat}
          onChange={(e) => {
            setIsOnblurFormat(e.target.checked || false);
          }}
        >
          失焦时格式化
        </Checkbox>
        <Checkbox
          style={{ marginLeft: "8px" }}
          checked={isAutoSave}
          onChange={async (e) => {
            const checked = e.target.checked || false;
            setIsAutoSave(checked);
            
            // 如果勾选自动保存，立即执行一次保存
            if (checked && canSave && fieldId && recordId && !isSwitchingFieldRef.current) {
              const table = await bitable.base.getActiveTable();
              await table.setCellValue(
                fieldId,
                recordId,
                JSON.stringify(jsonData, null, 2)
              );
              Toast.success("已自动保存");
            }
          }}
        >
          自动保存
        </Checkbox>
      </div>

      <JsonEditor
        onEditorMount={handleEditorMount}
        handleChange={handleJsonEditChange}
      />
    </main>
  );
}
