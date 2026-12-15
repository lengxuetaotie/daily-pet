# R8 / ProGuard 规则：只保留 Capacitor 桥接与插件入口，其余代码正常混淆压缩。
# Capacitor 通过反射查找 @CapacitorPlugin 类与 @PluginMethod 方法，
# JS 侧通过 addJavascriptInterface 调用，因此这些名字必须保留。

-keepattributes *Annotation*, Signature, InnerClasses, EnclosingMethod
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Capacitor 核心（WebView 桥接、JS 注入接口）
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keep class * extends com.getcapacitor.Plugin { *; }
-keepclassmembers class * extends com.getcapacitor.Plugin {
    @com.getcapacitor.PluginMethod public *;
}

# 官方插件（本地通知 / 触感等）同样走反射注册
-keep class com.capacitorjs.** { *; }

# 应用入口由 Manifest 引用，保留启动类名
-keep class com.lengxuetaotie.petcheckin.MainActivity { *; }

# WebView 的 JS 接口不能被混淆
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
