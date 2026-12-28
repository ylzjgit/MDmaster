import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { shortcutRows } from "../lib/shortcuts";
import { bridge } from "../lib/bridge";
import type { AppSettings } from "../types";

interface ModalProps {
  title: string;
  children: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  wide?: boolean;
}

export function Modal({ title, children, onClose, footer, wide }: ModalProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-mask" onMouseDown={onClose}>
      <div className={"modal" + (wide ? " is-wide" : "")} onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-button" onClick={onClose} title="关闭">
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

interface PromptDialogProps {
  title: string;
  label: string;
  defaultValue?: string;
  placeholder?: string;
  confirmText?: string;
  onCancel: () => void;
  onConfirm: (value: string) => void;
}

export function PromptDialog({ title, label, defaultValue, placeholder, confirmText, onCancel, onConfirm }: PromptDialogProps) {
  const [value, setValue] = useState(defaultValue ?? "");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    const dot = input.value.lastIndexOf(".");
    input.setSelectionRange(0, dot > 0 ? dot : input.value.length);
  }, []);

  const submit = () => {
    if (!value.trim()) return;
    onConfirm(value.trim());
  };

  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button className="ghost-button" onClick={onCancel}>
            取消
          </button>
          <button className="primary-button" onClick={submit}>
            {confirmText ?? "确定"}
          </button>
        </>
      }
    >
      <label className="field">
        <span>{label}</span>
        <input
          ref={inputRef}
          value={value}
          placeholder={placeholder}
          spellCheck={false}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") submit();
          }}
        />
      </label>
    </Modal>
  );
}

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmText?: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({ title, message, confirmText, danger, onCancel, onConfirm }: ConfirmDialogProps) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button className="ghost-button" onClick={onCancel}>
            取消
          </button>
          <button className={danger ? "danger-button" : "primary-button"} onClick={onConfirm}>
            {confirmText ?? "确定"}
          </button>
        </>
      }
    >
      <p className="confirm-message">{message}</p>
    </Modal>
  );
}

const CUSTOM_PRESETS = [
  {
    id: "smms",
    name: "SM.MS 免费图床（需注册拿 Token）",
    url: "https://sm.ms/api/v2/upload",
    field: "smfile",
    path: "data.url",
    headers: "Authorization: 你的SM.MS_TOKEN",
    prefix: "",
  },
  {
    id: "imgur",
    name: "Imgur（需 Client-ID）",
    url: "https://api.imgur.com/3/image",
    field: "image",
    path: "data.link",
    headers: "Authorization: Client-ID 你的CLIENT_ID",
    prefix: "",
  },
  {
    id: "generic",
    name: "通用（我自己填）",
    url: "",
    field: "file",
    path: "data.url",
    headers: "",
    prefix: "",
  },
];

export interface SettingsDialogProps {
  settings: AppSettings;
  onClose: () => void;
  onSave: (patch: Partial<AppSettings>) => Promise<void>;
  onTest: (patch: Partial<AppSettings>) => Promise<{ ok: boolean; url?: string; error?: string }>;
}

export function SettingsDialog({ settings, onClose, onSave, onTest }: SettingsDialogProps) {
  const [form, setForm] = useState<AppSettings>(settings);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [ipInfo, setIpInfo] = useState<{ ip: string; distinct: string[]; stable: boolean } | null>(null);
  const [ipBusy, setIpBusy] = useState(false);
  const [presetId, setPresetId] = useState("generic");

  const applyPreset = (id: string) => {
    setPresetId(id);
    const preset = CUSTOM_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    update({
      customUploadUrl: preset.url,
      customFieldName: preset.field,
      customUrlPath: preset.path,
      customHeaders: preset.headers,
      customUrlPrefix: preset.prefix,
    });
  };

  const checkIp = async () => {
    setIpBusy(true);
    try {
      const info = await bridge.net.publicIp();
      setIpInfo({ ip: info.ip, distinct: info.distinct, stable: info.stable });
    } catch {
      setIpInfo(null);
    } finally {
      setIpBusy(false);
    }
  };

  const update = (patch: Partial<AppSettings>) => setForm((current) => ({ ...current, ...patch }));

  const handleSave = async () => {
    setBusy(true);
    try {
      await onSave(form);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    setBusy(true);
    setResult(null);
    try {
      const outcome = await onTest(form);
      setResult(
        outcome.ok
          ? { ok: true, message: "上传成功：" + (outcome.url ?? "") }
          : { ok: false, message: outcome.error ?? "上传失败" }
      );
    } catch (error) {
      setResult({ ok: false, message: String((error as Error)?.message ?? error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="设置"
      onClose={onClose}
      footer={
        <>
          <button className="ghost-button" onClick={handleTest} disabled={busy || form.uploadProvider === "none"}>
            测试上传
          </button>
          <button className="ghost-button" onClick={onClose}>
            取消
          </button>
          <button className="primary-button" onClick={handleSave} disabled={busy}>
            保存
          </button>
        </>
      }
    >
      <div className="settings-section">
        <h3>图片存储</h3>
        <label className="field">
          <span>图片目录（相对工作区根目录）</span>
          <input
            value={form.imageDir}
            spellCheck={false}
            placeholder="assets"
            onChange={(event) => update({ imageDir: event.target.value })}
          />
        </label>
        <p className="settings-hint">
          在编辑区 <kbd>Ctrl+V</kbd> 粘贴截图或拖入图片文件，会自动保存到该目录，并在文档中插入相对路径。
        </p>
      </div>

      <div className="settings-section">
        <h3>复制到公众号时自动上传图片</h3>
        <label className="field">
          <span>上传方式</span>
          <select
            value={form.uploadProvider}
            onChange={(event) => update({ uploadProvider: event.target.value as AppSettings["uploadProvider"] })}
          >
            <option value="wechat">公众号官方接口（media/uploadimg）</option>
            <option value="custom">自定义图床接口（HTTP 上传）</option>
            <option value="github">GitHub 图床 + jsDelivr（免公众号白名单）</option>
            <option value="none">不上传，保留本地路径</option>
          </select>
        </label>

        {form.uploadProvider === "wechat" ? (
          <>
            <label className="field">
              <span>公众号 AppID</span>
              <input
                value={form.wechatAppId}
                spellCheck={false}
                placeholder="wx0000000000000000"
                onChange={(event) => update({ wechatAppId: event.target.value })}
              />
            </label>
            <label className="field">
              <span>公众号 AppSecret</span>
              <input
                type="password"
                value={form.wechatAppSecret}
                spellCheck={false}
                placeholder="开发者密码"
                onChange={(event) => update({ wechatAppSecret: event.target.value })}
              />
            </label>
            <p className="settings-hint">
              在公众号后台「设置与开发 → 基本配置」获取 AppID / AppSecret，并把本机公网 IP 加入 IP 白名单，否则取
              access_token 会被拒绝。上传后的图片地址属于公众号素材，仅在该公众号内可见。
            </p>
            <div className="settings-iprow">
              <button className="ghost-button" onClick={() => void checkIp()} disabled={ipBusy}>
                {ipBusy ? "检测中…" : "检测出口 IP"}
              </button>
              {ipInfo ? (
                ipInfo.stable ? (
                  <span className="settings-ip">
                    本机出口 IP：<b>{ipInfo.ip || "检测失败"}</b>，把它加入白名单即可
                  </span>
                ) : (
                  <span className="settings-ip is-warn">
                    出口 IP 在变化（{ipInfo.distinct.join(" / ")}），说明走运营商 NAT 池，白名单无法稳定命中 ——
                    建议改用 GitHub 图床或自定义图床
                  </span>
                )
              ) : (
                <span className="settings-ip">不知道要加哪个 IP 时，先点左边的检测</span>
              )}
            </div>
          </>
        ) : null}

        {form.uploadProvider === "custom" ? (
          <>
            <label className="field">
              <span>常见图床模板（选中后自动填好下面的字段，再改成你自己的值）</span>
              <select value={presetId} onChange={(event) => applyPreset(event.target.value)}>
                {CUSTOM_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="settings-grid2">
              <label className="field">
                <span>上传地址（POST multipart/form-data）</span>
                <input
                  value={form.customUploadUrl}
                  spellCheck={false}
                  placeholder="https://sm.ms/api/v2/upload"
                  onChange={(event) => update({ customUploadUrl: event.target.value })}
                />
              </label>
              <label className="field">
                <span>文件字段名</span>
                <input
                  value={form.customFieldName}
                  spellCheck={false}
                  placeholder="file"
                  onChange={(event) => update({ customFieldName: event.target.value })}
                />
              </label>
            </div>
            <div className="settings-grid2">
              <label className="field">
                <span>返回 JSON 路径（接口直接返回地址就填 text）</span>
                <input
                  value={form.customUrlPath}
                  spellCheck={false}
                  placeholder="data.url"
                  onChange={(event) => update({ customUrlPath: event.target.value })}
                />
              </label>
              <label className="field">
                <span>地址前缀（返回相对路径时自动拼接，可选）</span>
                <input
                  value={form.customUrlPrefix}
                  spellCheck={false}
                  placeholder="https://cdn.example.com"
                  onChange={(event) => update({ customUrlPrefix: event.target.value })}
                />
              </label>
            </div>
            <div className="settings-grid2">
              <label className="field">
                <span>请求头（每行 Key: Value，可选）</span>
                <textarea
                  rows={3}
                  value={form.customHeaders}
                  spellCheck={false}
                  placeholder={"Authorization: 你的token"}
                  onChange={(event) => update({ customHeaders: event.target.value })}
                />
              </label>
              <label className="field">
                <span>附加表单字段（每行 key=value，可选）</span>
                <textarea
                  rows={3}
                  value={form.customFields}
                  spellCheck={false}
                  placeholder={"album=blog"}
                  onChange={(event) => update({ customFields: event.target.value })}
                />
              </label>
            </div>
            <details className="settings-help" open>
              <summary>自定义图床怎么配？点这里看完整说明</summary>
              <div className="help-body">
                <p>
                  <b>它是干什么的：</b>点「复制到公众号」时，MDMaster 会把文档里引用的本地图片逐张 POST 到你的图床，把
                  HTML 中的地址换成返回的公网地址，再写入剪贴板。这样粘进微信编辑器图片能正常显示，而且
                  <b>不需要公众号的 access_token 和 IP 白名单</b>，公网 IP 会变也不受影响。
                </p>
                <p>
                  <b>每个字段怎么填：</b>
                </p>
                <ul>
                  <li>
                    <b>上传地址</b>：接收 multipart/form-data 的 POST 接口，例如 <code>https://sm.ms/api/v2/upload</code>
                  </li>
                  <li>
                    <b>文件字段名</b>：接口用来收图片的字段名。SM.MS 是 <code>smfile</code>，Imgur 是 <code>image</code>，多数自建接口是 <code>file</code>
                  </li>
                  <li>
                    <b>返回 JSON 路径</b>：从响应 JSON 取地址的路径，用点号分隔，例如 <code>data.url</code>；接口直接返回纯文本地址就填 <code>text</code>
                  </li>
                  <li>
                    <b>地址前缀</b>：图床只返回相对路径（如 <code>/2026/11/a.png</code>）时填域名，自动拼成完整地址
                  </li>
                  <li>
                    <b>请求头</b>：需要鉴权的图床在这里写，每行一条，例如 <code>Authorization: 你的token</code> 或 <code>Authorization: Client-ID xxx</code>
                  </li>
                  <li>
                    <b>附加表单字段</b>：接口还要求别的参数时写在这里，每行 <code>key=value</code>，例如 <code>album=blog</code>
                  </li>
                </ul>
                <p>
                  <b>怎么确认配好了：</b>点左下角「测试上传」，它会真的传一张 1×1 的图片；成功会直接显示公网地址，失败会带 HTTP 状态码和接口返回内容。
                </p>
                <p>
                  <b>常见报错对照：</b>
                </p>
                <ul>
                  <li>
                    <code>401 / 403</code>：鉴权头不对或 Token 过期
                  </li>
                  <li>
                    <code>400</code>：文件字段名不对，或缺必填参数
                  </li>
                  <li>
                    <b>返回的不是 JSON</b>：接口返回了 HTML，多半地址写错或需要登录；若接口直接返回 URL，把路径改成 <code>text</code>
                  </li>
                  <li>
                    <b>不是公网 URL</b>：图床返回的是相对路径，把「地址前缀」填上
                  </li>
                </ul>
                <p>
                  <b>对象存储怎么接：</b>阿里云 OSS、腾讯云 COS、七牛这类需要签名的存储，建议在前面挂一个能直接收 multipart 的小网关（或云函数），把上传交给它，返回 JSON 里的公网地址即可。
                </p>
              </div>
            </details>
          </>
        ) : null}

        {form.uploadProvider === "github" ? (
          <>
            <div className="settings-grid2">
              <label className="field">
                <span>仓库 owner</span>
                <input
                  value={form.githubOwner}
                  spellCheck={false}
                  placeholder="ylzjgit"
                  onChange={(event) => update({ githubOwner: event.target.value })}
                />
              </label>
              <label className="field">
                <span>仓库名</span>
                <input
                  value={form.githubRepo}
                  spellCheck={false}
                  placeholder="MDmaster-images"
                  onChange={(event) => update({ githubRepo: event.target.value })}
                />
              </label>
            </div>
            <div className="settings-grid2">
              <label className="field">
                <span>分支</span>
                <input
                  value={form.githubBranch}
                  spellCheck={false}
                  placeholder="main"
                  onChange={(event) => update({ githubBranch: event.target.value })}
                />
              </label>
              <label className="field">
                <span>图片目录（仓库内）</span>
                <input
                  value={form.githubPath}
                  spellCheck={false}
                  placeholder="mdimages"
                  onChange={(event) => update({ githubPath: event.target.value })}
                />
              </label>
            </div>
            <label className="field">
              <span>GitHub Token（需要该仓库 Contents 写权限）</span>
              <input
                type="password"
                value={form.githubToken}
                spellCheck={false}
                placeholder="github_pat_..."
                onChange={(event) => update({ githubToken: event.target.value })}
              />
            </label>
            <p className="settings-hint">
              图片会提交到指定仓库，再用 jsDelivr 镜像输出公网地址（上传后自动挑选 fastly / gcore / cdn
              中能通的域名）。这条路不需要公众号白名单，适合公网 IP 会变的宽带。建议单独建一个公开仓库专门放图。
            </p>
          </>
        ) : null}

        {result ? (
          <p className={"settings-result" + (result.ok ? " is-ok" : " is-error")}>{result.message}</p>
        ) : null}
      </div>

      <p className="settings-note">
        凭据仅保存在本机用户目录（明文存放），请勿在共享电脑上配置。© 北京云林智炬信息科技有限公司
      </p>
    </Modal>
  );
}

export function ShortcutDialog({ onClose }: { onClose: () => void }) {
  const rows = shortcutRows();
  const groups = Array.from(new Set(rows.map((row) => row.group)));

  return (
    <Modal title="快捷键" wide onClose={onClose}>
      <div className="shortcut-groups">
        {groups.map((group) => (
          <div className="shortcut-group" key={group}>
            <h3>{group}</h3>
            <ul>
              {rows
                .filter((row) => row.group === group)
                .map((row) => (
                  <li key={row.keys + row.label}>
                    <span>{row.label}</span>
                    <kbd>{row.keys}</kbd>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </Modal>
  );
}
