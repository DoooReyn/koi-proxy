import { Koi, KoiPlugin } from "koi-core";
import { KoiDeepProxyOptions } from "./koi-typings";

/** 深层代理 */
class DeepProxy<T extends object> {
    /** 代理缓存 */
    private proxyCache = new WeakMap();
    /** 属性路径缓存 */
    private pathCache = new WeakMap();
    /** 深层代理配置 */
    private readonly options: Required<KoiDeepProxyOptions>;

    /**
     * 深层代理构造
     * @param target 被代理的对象
     * @param handler 代理处理器
     * @param options 深层代理配置
     */
    constructor(private target: T, private handler: ProxyHandler<any>, options: KoiDeepProxyOptions = {}) {
        this.options = {
            proxyArrays: false,
            proxyFunctions: false,
            maxDepth: 10,
            filter: () => true,
            ...options,
        };
    }

    /**
     * 生成深层代理
     * @returns
     */
    public create(): T {
        return this.makeDeepProxy(this.target, []);
    }

    /**
     * 生成深层代理
     * @param obj 被代理的（属性）对象
     * @param path 属性路径
     * @returns
     */
    private makeDeepProxy(obj: any, path: string[]): any {
        // 检查深度限制
        if (path.length >= this.options.maxDepth) {
            return obj;
        }

        // 基础类型检查
        if (!this.shouldProxy(obj, path)) {
            return obj;
        }

        // 缓存检查
        if (this.proxyCache.has(obj)) {
            return this.proxyCache.get(obj);
        }

        const proxy = new Proxy(obj, {
            get: (target: any, prop: string | symbol, receiver: any) => {
                const value = Reflect.get(target, prop, receiver);
                const newPath = [...path, String(prop)];

                // 递归代理嵌套对象
                if (this.shouldProxy(value, newPath)) {
                    const proxiedValue = this.makeDeepProxy(value, newPath);
                    this.pathCache.set(proxiedValue, newPath);
                    return proxiedValue;
                }

                // 调用用户处理器
                if (this.handler.get) {
                    return this.handler.get(target, prop, receiver);
                }

                return value;
            },

            set: (target: any, prop: string | symbol, value: any, receiver: any) => {
                const newPath = [...path, String(prop)];

                // 代理新设置的对象
                if (this.shouldProxy(value, newPath) && !this.isProxied(value)) {
                    const proxiedValue = this.makeDeepProxy(value, newPath);
                    this.pathCache.set(proxiedValue, newPath);
                }

                // 调用用户处理器
                if (this.handler.set) {
                    const result = this.handler.set(target, prop, value, receiver);
                    if (result) {
                        Reflect.set(target, prop, value, receiver);
                    }
                    return result;
                }

                return Reflect.set(target, prop, value, receiver);
            },

            deleteProperty: (target: any, prop: string | symbol) => {
                const value = target[prop];
                if (this.proxyCache.has(value)) {
                    const proxiedValue = this.proxyCache.get(value)!;
                    this.proxyCache.delete(value);
                    this.pathCache.delete(proxiedValue);
                }

                if (this.handler.deleteProperty) {
                    return this.handler.deleteProperty(target, prop);
                }

                return Reflect.deleteProperty(target, prop);
            },

            // 传递其他处理器
            ...this.handler,
        });

        // 缓存代理和路径
        this.proxyCache.set(obj, proxy);
        this.pathCache.set(proxy, path);

        return proxy;
    }

    /**
     * 检测对象是否需要代理
     * @param obj 对象（属性）
     * @param path 路径
     * @returns
     */
    private shouldProxy(obj: any, path: string[]): boolean {
        // 基础类型检查
        if (typeof obj !== "object" || obj === null) {
            return false;
        }

        // 数组检查
        if (Array.isArray(obj) && !this.options.proxyArrays) {
            return false;
        }

        // 函数检查
        if (typeof obj === "function" && !this.options.proxyFunctions) {
            return false;
        }

        // 自定义过滤器
        if (!this.options.filter(obj, path)) {
            return false;
        }

        return true;
    }

    /** 获取对象在代理中的路径 */
    public getPath(obj: any): string[] | undefined {
        if (this.proxyCache.has(obj)) {
            return this.pathCache.get(this.proxyCache.get(obj));
        }
        return undefined;
    }

    /** 检查对象是否被此深度代理管理 */
    public isProxied(obj: any): boolean {
        return this.proxyCache.has(obj) || this.pathCache.has(obj);
    }
}

@Koi.Reg("DeepProxy")
export class KoiDeepProxy extends KoiPlugin {
    override readonly name: string = "Koi.Plugin.DeepProxy";
    override readonly version: string = "1.0.0";
    override readonly description: string = "深层代理插件";
    override readonly author: string = "Koi Team | DoooReyn";

    override onAttach(): void {}
    override onDetach(): void {}

    /**
     * 创建深层代理构造
     * @param target 被代理的对象
     * @param handler 代理处理器
     * @param options 深层代理配置
     */
    public create<T extends object>(target: T, handler?: ProxyHandler<T>, options?: KoiDeepProxyOptions): DeepProxy<T> {
        const proxy = new DeepProxy<T>(target, handler || {}, options);
        proxy.create();
        return proxy;
    }
}
