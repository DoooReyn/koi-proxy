/** 深层代理配置 */
export interface KoiDeepProxyOptions {
    /** 是否代理数组 */
    proxyArrays?: boolean;
    /** 是否代理函数 */
    proxyFunctions?: boolean;
    /** 最大代理深度 */
    maxDepth?: number;
    /** 自定义过滤器，返回 false 的对象不会被代理 */
    filter?: (obj: any, path: string[]) => boolean;
}