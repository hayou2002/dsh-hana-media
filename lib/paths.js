/**
 * dsh-hana-media 数据布局（独立于 dsh-hana 记忆插件）。
 *
 *   <DSH_HOME>/hana-media/
 *     settings.json          用户配置：provider、凭据、默认模型、参数
 *     generated/             生成的图片 / 视频文件
 *     tasks/                 生成任务记录（历史与重试）
 */
import { homedir } from 'node:os'
import { join } from 'node:path'

export function resolveRoot() {
  const home = process.env.DSH_HOME || join(homedir(), '.dsh')
  return join(home, 'hana-media')
}

export function mediaPaths(root = resolveRoot()) {
  return {
    root,
    settingsFile: join(root, 'settings.json'),
    generatedDir: join(root, 'generated'),
    tasksDir: join(root, 'tasks'),
  }
}
