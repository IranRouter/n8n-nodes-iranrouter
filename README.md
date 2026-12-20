<p align="center">
  <a href="https://iranrouter.github.io/"><img src="./assets/icon.svg" alt="IranRouter n8n Node" width="64" height="64"></a>
</p>

# n8n-nodes-iranrouter

Official-style **n8n community node** for [IranRouter](https://iranrouter.com/en?utm_source=github&utm_medium=referral&utm_campaign=evergreen-n8n-nodes&utm_content=readme-intro-en) (`iranrouter.com`) — the AI API gateway for Iran providing 570+ models (GPT, Claude, Gemini, DeepSeek, and more) through one `ir-` API key with Rial billing and zero foreign card requirement.

## Features

- **Zero runtime dependencies** — uses n8n's built-in `httpRequestWithAuthentication`
- **Dedicated `IranRouter API` credential** with built-in connection test (`GET /v1/models`, zero token cost)
- **Operations:**
  - **Chat Completion** (`POST /v1/chat/completions`) with system prompt, `maxTokens`, `temperature`, and optional `JSON Mode`
  - **List Models** (`GET /v1/models`) returning sorted, unique model IDs accessible to your key
- **Security & error hygiene:** HTTPS enforcement (HTTP allowed only for loopback), blocks accidental `/chat/completions` or `/anthropic` URL suffixes, secret redaction in error messages, and full `continueOnFail()` support
- **Offline TDD test suite** running on Node.js 24 (`node --test`) with zero API cost

## Setup in n8n

1. In n8n, open **Settings → Community Nodes** and install `n8n-nodes-iranrouter` (after publishing to npm), or build locally with `npm install && npm run build`.
2. Create an **IranRouter API** credential:
   - **API Key:** your `ir-...` key (create a dedicated key with a daily budget limit for every workflow!)
   - **Base URL:** `https://iranrouter.com/v1` (stop at `/v1`)
3. Add the **IranRouter** node to your workflow and choose **Chat Completion** or **List Models**.

> Prefer n8n's built-in OpenAI node? See our [n8n credential guide](https://iranrouter.com/en/docs/guides/tools/n8n?utm_source=github&utm_medium=referral&utm_campaign=evergreen-n8n-nodes&utm_content=readme-n8n-en).

## Free plan vs Pay-as-you-go

- **Free plan:** `deepseek/deepseek-v4-flash:free`
- **Pay-as-you-go key:** drop `:free` (`deepseek/deepseek-v4-flash`) or pick any model from [iranrouter.com/en/models](https://iranrouter.com/en/models?utm_source=github&utm_medium=referral&utm_campaign=evergreen-n8n-nodes&utm_content=readme-models-en). Calling a `:free` ID on a pay-as-you-go key returns `403 model_plan_only`.

## Tests & CI

```bash
npm test      # Offline unit tests (zero API cost)
npm run build # Compiles TypeScript + copies icon & metadata to dist/
```

---

<div dir="rtl">

## نود اختصاصی n8n برای ایران روتر

این مخزن نود آماده **n8n** برای اتصال مستقیم ورک‌فلوهای اتوماسیون به درگاه رسمی [ایران روتر](https://iranrouter.com/fa?utm_source=github&utm_medium=referral&utm_campaign=evergreen-n8n-nodes&utm_content=readme-intro-fa) (`iranrouter.com`) است — بدون نیاز به کارت ارزی، با پرداخت ریالی و یک کلید `ir-` برای بیش از ۵۷۰ مدل هوش مصنوعی.

### امکانات کلیدی

- **بدون وابستگی خارجی در زمان اجرا**
- **Credential اختصاصی `IranRouter API`** با تست اتصال خودکار روی `GET /v1/models` (بدون مصرف توکن)
- **عملیات‌های آماده:**
  - **Chat Completion:** ارسال پرامپت و System Prompt همراه با `Max Tokens`، `Temperature` و **JSON Mode**
  - **List Models:** دریافت فهرست دقیق مدل‌های مجاز کلید شما
- **امنیت و کنترل خطا:** اجبار HTTPS، تشخیص خطای رایج آدرس پایه، حذف کلید API از متن خطاها و ترجمه واضح خطاهای `401`، `403 model_plan_only` و `429`

### توصیه مهم برای اتوماسیون‌ها

قبل از رها کردن یک ورک‌فلو در n8n، حتماً برای آن یک کلید اختصاصی **ایران روتر** با **سقف بودجه روزانه** بسازید تا یک حلقه خطادار باعث مصرف ناخواسته نشود.

### لینک‌های رسمی و مخازن مرتبط

- [راهنمای اتصال n8n (فارسی)](https://iranrouter.com/fa/docs/guides/tools/n8n?utm_source=github&utm_medium=referral&utm_campaign=evergreen-n8n-nodes&utm_content=readme-n8n-fa)
- [شروع سریع فارسی](https://iranrouter.com/fa/docs/quickstart?utm_source=github&utm_medium=referral&utm_campaign=evergreen-n8n-nodes&utm_content=readme-quickstart-fa)
- [فهرست مدل‌های ایران روتر](https://iranrouter.com/fa/models?utm_source=github&utm_medium=referral&utm_campaign=evergreen-n8n-nodes&utm_content=readme-models-fa)
- [پرتال پروژه‌های متن‌باز](https://iranrouter.github.io/) · [نمونه‌کدها](https://github.com/IranRouter/examples) · [ابزارهای کدنویسی](https://github.com/IranRouter/ai-coding-setup) · [ربات تلگرام](https://github.com/IranRouter/telegram-ai-bot-template)

> تنها وب‌سایت رسمی برند ایران روتر **iranrouter.com** است.

</div>

## Contributing & Security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).
