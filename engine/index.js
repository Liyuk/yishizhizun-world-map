// @ts-check
/**
 * 引擎入口占位（M0 边界校验阶段）。
 * 本目录只放通用引擎代码，不得出现任何内容包的专有名词；题材内容由内容包注入。
 * @module engine
 */

/**
 * 场景标识。具体场景由内容包与表现层决定，这里只列出引擎支持的通用场景。
 * @typedef {"title" | "map" | "interior" | "battle" | "samsara"} SceneId
 */

/** 引擎对外接口版本，内容包清单据此声明兼容性。 */
export const ENGINE_API_VERSION = 1;

/**
 * 判断字符串是否为引擎支持的场景。
 * @param {string} name
 * @returns {name is SceneId}
 */
export function isSceneId(name) {
  return name === "title" || name === "map" || name === "interior" || name === "battle" || name === "samsara";
}
