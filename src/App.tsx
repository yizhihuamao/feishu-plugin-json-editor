import "./App.css";
import { bitable, IEventCbCtx } from "@lark-base-open/js-sdk";
import { Button, Checkbox, Collapse, Modal, Toast } from "@douyinfe/semi-ui";
import { useState, useEffect, useRef } from "react";
import JsonEditor from "./components/JsonEditor";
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
  const [jsonData, setJsonData] = useState<string>("string"); // 当前编辑的json数据
  const [isOnblurFormat, setIsOnblurFormat] = useState<boolean>(false); // 是否失焦时格式化
  const [isAutoSave, setIsAutoSave] = useState<boolean>(true); // 是否自动保存
  const [canSave, setCanSave] = useState(true); // 检查当前是否能保存

  const isOnblurFormatRef = useRef(true);
  const isAutoSaveRef = useRef(false);
  const isSwitchingFieldRef = useRef(false); // 标记是否正在切换字段
  const jsonEditorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const [currentRowData, setCurrentRowData] = useState<any>(null);

  /**
   * 根据元信息，转换当前行数据为JSON格式
   * @param currentRowData 当前行数据
   * @param fieldMetaList 字段元信息列表
   * @returns 转换后的JSON对象
   */
  const transformData = (
    currentRowData: { fields: any },
    fieldMetaList: any[]
  ) => {
    const result: any = {};

    // 创建字段ID到名称的映射
    const fieldMap: any = {};
    fieldMetaList.forEach((field) => {
      fieldMap[field.id] = field.name;
    });

    // 遍历currentRowData中的fields
    Object.keys(currentRowData.fields).forEach((fieldId) => {
      const fieldName = fieldMap[fieldId];
      const fieldValues = currentRowData.fields[fieldId];

      if (fieldName && fieldValues) {
        let textValues = [];

        if (Array.isArray(fieldValues)) {
          // 处理数组类型的字段值
          textValues = fieldValues
            .filter((item) => item && item.text) // 过滤掉没有text的项
            .map((item) => item.text);
        } else if (fieldValues.text) {
          // 处理对象类型的字段值
          textValues = [fieldValues.text];
        }

        if (textValues.length > 0) {
          result[fieldName] = textValues.join("\n");
        }
      }
    });

    return result;
  };

  /**
   * 根据单元格名称获取单元格ID
   * @param fieldName 字段名称
   * @param fieldMetaList 字段元信息列表
   * @return 字段ID或null
   */
  const getFieldIdByName = (fieldName: any, fieldMetaList: any[]) => {
    const field = fieldMetaList.find((item) => item.name === fieldName);
    return field ? field.id : null;
  };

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

    // 3. 获取字段名称
    // const field = await table.getFieldById(fieldId);
    // const fieldName = await field.getName();

    // 获取所有行的数据
    // const fieldList = await table.getRecords({});
    // 获取字段元信息，比如列名、描述等信息
    const fieldMetaList = await table.getFieldMetaList();

    // 查询当前行数据
    // const currentRowData = fieldList.records.find((record) => record.recordId === recordId);
    const currentRowData = await table.getRecordById(recordId);

    // 保存当前行数据
    setCurrentRowData(transformData(currentRowData, fieldMetaList));

    setFieldId(fieldId);
    setRecordId(recordId);

    try {
      setJsonData(cellValue);
      // !这边要用设置值的方式，不能用 value 属性，因为 value 属性是受控的，
      // !设置了 value 之后，编辑器会重新渲染，导致配置的失焦不格式化失效
      jsonEditorRef.current?.setValue(cellValue);
    } catch (error) {
      setJsonData("");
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
    // 未选中则抛错方法
    if (!currentRowData) {
      return Toast.error("请先选择一个单元格");
    }
    const table = await bitable.base.getActiveTable();

    // if (!canSave) {
    //   return Toast.error("JSON格式错误，无法更新");
    // }
    if (!fieldId || !recordId) {
      return Toast.error("请先选择一个单元格");
    }
    const res = await table.setCellValue(
      fieldId,
      recordId,
      // JSON.stringify(jsonData, null, 2)
      jsonData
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
      // const json = JSON.parse(value);
      setJsonData(value);
      setCanSave(true);

      // 自动保存逻辑 - 只有在不是切换字段的情况下才执行
      if (
        isAutoSaveRef.current &&
        !isSwitchingFieldRef.current &&
        fieldId &&
        recordId
      ) {
        const table = await bitable.base.getActiveTable();
        await table.setCellValue(
          fieldId,
          recordId,
          // JSON.stringify(json, null, 2)
          value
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

  const JumpToOfficialGroup = (e: React.MouseEvent) => {
    // 防止冒泡
    e.stopPropagation();
    window.open(
      "https://applink.feishu.cn/client/chat/chatter/add_by_link?link_token=954udc76-70e7-47c6-93eb-72da9f7f3b82",
      "_blank"
    );
  };

  /**
   * 缩进方法
   */
  const indent = (num: number) => {
    return " ".repeat(num);
  };

  /**
   * 通用替换方法
   * @param {*} template
   * @param {*} fields
   * @returns
   */
  const replaceVariables = (template: any, fields: any) => {
    if (!template || !fields) return template;

    let result = template;
    // 替换所有 {数字} 格式的占位符
    for (let i = 0; i < fields.length; i++) {
      const replacement = `{${fields[i]}}`;
      result = result
        .replace(new RegExp(`\\{${i}\\}`, "g"), replacement)
        .replace(": ", "_");
    }
    return result;
  };

  /**
   * 生成输出
   * @param {*} prefix
   * @param {*} resData
   * @returns
   */
  const generateOutput = (prefix: any, resData: any, isComment?: boolean) => {
    let locales = "";
    let output = "";
    const localeKeys = new Set(); // 用于检测重复键

    resData.forEach((o: { [x: string]: any }) => {
      // 每条记录的注释
      let itemComments = "";
      if (isComment) {
        itemComments += `${indent(4)}// ${o["场景描述"]}\n`;
        itemComments += `${indent(4)}// - event type: ${o["event type"]}\n`;
        itemComments += `${indent(4)}// - event name: ${o["event name"]}\n`;
        itemComments += `${indent(4)}// - 字段: ${o["event content"]?.replace(
          /\n/g,
          ", "
        )}\n`;
      }

      // 字段数组
      const fields = o["event content"]
        ?.split("\n")
        .map((line: string) => line.trim())
        .filter((line: string | any[]) => line.length > 0);
      // 翻译内容数组
      const translations = o["翻译内容"]
        ?.split("\n")
        .map((line: string) => line.trim())
        .filter((line: string | any[]) => line.length > 0);

      if (isComment) {
        itemComments += `${indent(4)}// - 输出:\n`;
        translations.forEach((line: any) => {
          itemComments += `${indent(4)}//${indent(8)}${replaceVariables(
            line,
            fields
          )}\n`;
        });
      }

      const title = replaceVariables(translations?.[0], fields);
      // content 不一定有
      const content = translations?.[1]
        ? "\n        " + replaceVariables(translations?.[1], fields)
        : "";
      const eventTypeU = o["event type"].toUpperCase();
      const eventNameU = o["event name"].toUpperCase();

      const contentLocalesKey = content
        ? `\n${indent(12)}contentKey: "${o["event type"]}_${
            o["event name"]
          }_content",`
        : "";
      const variables = fields
        ? `\n${indent(12)}variables: [${fields
            ?.map((f: any) => `"${f}"`)
            .join(", ")}],`
        : "";

      // 每条记录的代码
      const itemCode = `const res = { // del\n${indent(
        4
      )}[\`\${EventType.${eventTypeU}}_\${EventName.${eventNameU}}\`]: {
${indent(8)}default: {
${indent(12)}titleKey: "${o["event type"]}_${
        o["event name"]
      }_title",${contentLocalesKey}${variables}
${indent(8)}},
${indent(4)}},
} // del
`;

      // 先注释后代码的格式
      output += itemComments + itemCode + "\n";

      const titleKey = `"${prefix}${o["event type"]}_${o["event name"]}_title"`;
      const contentKey = content
        ? `"${prefix}${o["event type"]}_${o["event name"]}_content"`
        : "";

      // 检测title键是否重复
      const titleLine = `${titleKey}: "${title?.trim()}",`;
      if (localeKeys.has(titleKey)) {
        locales += `${indent(4)}// ${titleLine} // 重复键，需要人工核对\n`;
      } else {
        localeKeys.add(titleKey);
        locales += `${indent(4)}${titleLine}\n`;
      }

      // 检测content键是否重复（如果存在）
      if (content && contentKey) {
        const contentLine = `${contentKey}: "${content?.trim()}",`;
        if (localeKeys.has(contentKey)) {
          locales += `${indent(4)}// ${contentLine} // 重复键，需要人工核对\n`;
        } else {
          localeKeys.add(contentKey);
          locales += `${indent(4)}${contentLine}\n`;
        }
      }
    });
    return {
      output,
      locales,
    };
  };

  const errorModal = (error: Error) => {
    return Modal.error({
      title: "脚本执行错误",
      content: (
        // 自动换行
        <div style={{ wordBreak: "break-all" }}>
          {(error as Error).message}
          {/* {String(error)} */}
        </div>
      ),
      onOk() {},
    });
  };

  /**
   * 生成Timeline事件代码
   */
  const generateTimelineEventCode = async () => {
    // 未选中则抛错方法
    if (!currentRowData) {
      return Toast.error("请先选择一个单元格");
    }
    const table = await bitable.base.getActiveTable();
    const fieldMetaList = await table.getFieldMetaList();

    // const fieldId = getFieldIdByName("测试", fieldMetaList);
    // 写入这个单元格
    if (fieldId && recordId) {
      // const { output, locales } = generateOutput(
      //   "cdr_recording.cdr_advanced.detail.",
      //   [currentRowData]
      // );
      // const { output, locales } = eval(textAreaValue);
      try {
        const output = eval(`(()=>{\n${textAreaValue}\n})()`);
        
        await table.setCellValue(fieldId, recordId, output);
        
        // 更新到编辑器
        jsonEditorRef.current?.setValue(output);
        // jsonEditorRef.current?.setValue(output + `/*\n${locales}*/`);
        
        // Toast.success("写入成功");
      } catch (error) {
        errorModal(error as Error);
      }
    }
  };

  const scriptsContent = `/**
   * 缩进方法
   */
  const indent = (num) => {
    return " ".repeat(num);
  };

  /**
   * 通用替换方法
   * @param {*} template
   * @param {*} fields
   * @returns
   */
  const replaceVariables = (template, fields) => {
    if (!template || !fields) return template;

    let result = template;
    // 替换所有 {数字} 格式的占位符
    for (let i = 0; i < fields.length; i++) {
      const replacement = \`{\${fields[i]}}\`;
      result = result
        .replace(new RegExp(\`\\\\{\${i}\\\\}\`, "g"), replacement)
        .replace(": ", "_");
    }
    return result;
  };
  /**
   * 生成输出
   * @param {*} prefix
   * @param {*} resData
   * @returns
   */
  const generateOutput = (prefix, resData, isComment) => {
    let locales = "";
    let output = "";
    const localeKeys = new Set(); // 用于检测重复键

    resData.forEach((o) => {
      // 每条记录的注释
      let itemComments = "";
      if (isComment) {
        itemComments += \`\${indent(4)}// \${o["场景描述"]}\\n\`;
        itemComments += \`\${indent(4)}// - event type: \${o["event type"]}\\n\`;
        itemComments += \`\${indent(4)}// - event name: \${o["event name"]}\\n\`;
        itemComments += \`\${indent(4)}// - 字段: \${o["event content"]?.replace(
          /\\n/g,
          ", "
        )}\\n\`;
      }

      // 字段数组
      const fields = o["event content"]
        ?.split("\\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
      // 翻译内容数组
      const translations = o["翻译内容"]
        ?.split("\\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0);

      if (isComment) {
        itemComments += \`\${indent(4)}// - 输出:\\n\`;
        translations.forEach((line) => {
          itemComments += \`\${indent(4)}//\${indent(8)}\${replaceVariables(
            line,
            fields
          )}\\n\`;
        });
      }

      const title = replaceVariables(translations?.[0], fields);
      // content 不一定有
      const content = translations?.[1]
        ? "\\n        " + replaceVariables(translations?.[1], fields)
        : "";
      const eventTypeU = o["event type"].toUpperCase();
      const eventNameU = o["event name"].toUpperCase();

      const contentLocalesKey = content
        ? \`\\n\${indent(12)}contentKey: "\${o["event type"]}_\${
            o["event name"]
          }_content",\`
        : "";
      const variables = fields
        ? \`\\n\${indent(12)}variables: [\${fields
            ?.map((f) => \`"\${f}"\`)
            .join(", ")}],\`
        : "";

      // 每条记录的代码
      const itemCode = \`const res = { // del\\n\${indent(
        4
      )}[\\\`\\\${EventType.\${eventTypeU}}_\\\${EventName.\${eventNameU}}\\\`]: {
\${indent(8)}default: {
\${indent(12)}titleKey: "\${o["event type"]}_\${
        o["event name"]
      }_title",\${contentLocalesKey}\${variables}
\${indent(8)}},
\${indent(4)}},
} // del
\`;

      // 先注释后代码的格式
      output += itemComments + itemCode + "\\n";

      const titleKey = \`"\${prefix}\${o["event type"]}_\${o["event name"]}_title"\`;
      const contentKey = content
        ? \`"\${prefix}\${o["event type"]}_\${o["event name"]}_content"\`
        : "";

      // 检测title键是否重复
      const titleLine = \`\${titleKey}: "\${title?.trim()}",\`;
      if (localeKeys.has(titleKey)) {
        locales += \`\${indent(4)}// \${titleLine} // 重复键，需要人工核对\\n\`;
      } else {
        localeKeys.add(titleKey);
        locales += \`\${indent(4)}\${titleLine}\\n\`;
      }

      // 检测content键是否重复（如果存在）
      if (content && contentKey) {
        const contentLine = \`\${contentKey}: "\${content?.trim()}",\`;
        if (localeKeys.has(contentKey)) {
          locales += \`\${indent(4)}// \${contentLine} // 重复键，需要人工核对\\n\`;
        } else {
          localeKeys.add(contentKey);
          locales += \`\${indent(4)}\${contentLine}\\n\`;
        }
      }
    });
    return {
      output,
      locales,
    };
  };
  const { output,locales } = generateOutput("cdr_recording.cdr_advanced.detail.", [currentRowData]);

  // return JSON.stringify(currentRowData, null, 4);
  return output + \`/*\\n\${locales} */\`;`;

  // 在组件顶部添加常量
  const SCRIPT_STORAGE_KEY = "custom_script_content_js";

  // 修改默认脚本的获取逻辑
  const getDefaultScript = () => {
    // 优先从 localStorage 读取
    const savedScript = localStorage.getItem(SCRIPT_STORAGE_KEY);
    if (savedScript) {
      return savedScript;
    }

    // 如果 localStorage 中没有，则返回默认脚本（不包含外层包装）
    return scriptsContent;
  };

  // 自定义脚本内容
  const [textAreaValue, setTextAreaValue] = useState(getDefaultScript());
  //   const [textAreaValue, setTextAreaValue] = useState(`(()=>{
  //   return currentRowData['通话场景'];
  // })()`);
  const handleTextAreaChange = (value?: string) => {
    if (!value) return;
    setTextAreaValue(value);

    // 保存到 localStorage
    try {
      localStorage.setItem(SCRIPT_STORAGE_KEY, value);
    } catch (error) {
      console.warn("Failed to save script to localStorage:", error);
    }
  };
  const handleTextAreaBtnClick = (e: any) => {
    // 防止冒泡
    e.stopPropagation();
    // 未选中则抛错方法
    if (!currentRowData) {
      return Toast.error("请先选择一个单元格");
    }
    try {
      // 执行时自动添加外层包装
      const result = eval(`(()=>{\n${textAreaValue}\n})()`);
      Modal.info({
        modalContentClass: "json-editor-modal",
        title: "执行结果",
        content: (
          // <div>
          //   <pre>{result}</pre>
          // </div>
          <JsonEditor defaultValue={result} height="400px" />
        ),
        onOk() {},
      });
    } catch (error) {
      errorModal(error as Error);
      console.error("Error evaluating TextArea:", error);
    }
  };

  const jsonEditorRef2 = useRef<editor.IStandaloneCodeEditor | null>(null);
  /**
   * 编辑器挂载事件处理
   * @param editor 编辑器实例
   * @param monaco Monaco实例
   */
  const handleEditorMount2 = (
    editor: editor.IStandaloneCodeEditor
    // monaco: Monaco
  ) => {
    jsonEditorRef2.current = editor;
    // 监听失焦事件
    // editor.onDidBlurEditorText(() => {
    //   handleBlur();
    // });
  };

  const getCurrentCell = () => {
    if (currentRowData) {
      if (currentRowData?.["id"]) {
        return `，当前：${currentRowData?.["id"] || ""}`;
      }
      return "，当前：已选中";
    }
    return "，当前：未选中";
  };
  const format2 = (e: React.MouseEvent) => {
    // 防止冒泡
    e.stopPropagation();
    if (jsonEditorRef2?.current) {
      jsonEditorRef2?.current
        ?.getAction?.("editor.action.formatDocument")
        ?.run();
    }
  };

  return (
    <main className="main">
      <Collapse defaultActiveKey={["2"]} keepDOM>
        <Collapse.Panel
          header={`自定义处理脚本${getCurrentCell()}`}
          itemKey="1"
          extra={
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Button onClick={format2}>格式化</Button>
              <Button onClick={handleTextAreaBtnClick}>测试脚本</Button>
            </div>
          }
        >
          <JsonEditor
            defaultValue={textAreaValue}
            height="400px"
            onEditorMount={handleEditorMount2}
            handleChange={handleTextAreaChange}
          />
        </Collapse.Panel>
        <Collapse.Panel
          header={`更新单元格${getCurrentCell()}`}
          itemKey="2"
          extra={
            <Button
              style={{ marginLeft: "auto" }}
              theme="borderless"
              onClick={JumpToOfficialGroup}
            >
              官方群
            </Button>
          }
        >
          <div
            style={{
              marginBottom: 12,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <Button theme="solid" onClick={() => updateRecord()}>
              更新到单元格
            </Button>
            <Button theme="solid" onClick={() => format()}>
              格式化
            </Button>
            <Button theme="solid" onClick={() => generateTimelineEventCode()}>
              生成代码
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
                if (
                  checked &&
                  canSave &&
                  fieldId &&
                  recordId &&
                  !isSwitchingFieldRef.current
                ) {
                  const table = await bitable.base.getActiveTable();
                  await table.setCellValue(
                    fieldId,
                    recordId,
                    // JSON.stringify(jsonData, null, 2)
                    jsonData
                  );
                  Toast.success("已自动保存");
                }
              }}
            >
              自动保存
            </Checkbox>
          </div>

          <JsonEditor
            height="400px"
            onEditorMount={handleEditorMount}
            handleChange={handleJsonEditChange}
          />
        </Collapse.Panel>
      </Collapse>
      {/* <h4 style={{ marginBottom: 4 }}>
        自定义处理脚本：
        <Button onClick={() => handleTextAreaBtnClick()}>测试</Button>
      </h4> */}
      {/* <JsonEditor
        height="300px"
        onEditorMount={handleEditorMount2}
        handleChange={handleTextAreaChange}
      /> */}
    </main>
  );
}
