import type {
  IExecuteFunctions,
  ILoadOptionsFunctions,
  INodeExecutionData,
  INodePropertyOptions,
  INodeType,
  INodeTypeDescription,
} from "n8n-workflow";
import { NodeConnectionTypes, NodeOperationError } from "n8n-workflow";

import {
  DEFAULT_MODEL,
  buildChatPayload,
  extractAssistantMessage,
  extractModelIds,
  formatCaughtError,
  normalizeBaseUrl,
  validateApiKey,
} from "../../src/iranrouter.js";

interface IranRouterCredentials {
  apiKey?: string;
  baseUrl?: string;
}

export class IranRouter implements INodeType {
  description: INodeTypeDescription = {
    displayName: "IranRouter",
    name: "iranRouter",
    icon: "file:iranrouter.svg",
    group: ["transform"],
    version: 1,
    subtitle: '={{$parameter["operation"]}}',
    description: "Connect n8n workflows to the IranRouter API (iranrouter.com) with 500+ AI models",
    defaults: {
      name: "IranRouter",
    },
    usableAsTool: true,
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    credentials: [
      {
        name: "iranRouterApi",
        required: true,
      },
    ],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        noDataExpression: true,
        options: [
          {
            name: "Chat Completion",
            value: "chat",
            description: "Send a prompt to an IranRouter model via /v1/chat/completions",
            action: "Send a chat completion",
          },
          {
            name: "List Models",
            value: "listModels",
            description: "List the exact model IDs your API key can access via /v1/models",
            action: "List accessible models",
          },
        ],
        default: "chat",
      },
      {
        displayName: "Model Selection",
        name: "modelMode",
        type: "options",
        noDataExpression: true,
        displayOptions: {
          show: {
            operation: ["chat"],
          },
        },
        options: [
          {
            name: "By ID",
            value: "custom",
            description: "Enter an exact model ID or expression",
          },
          {
            name: "From List",
            value: "fromList",
            description: "Load accessible models from GET /v1/models",
          },
        ],
        default: "custom",
      },
      {
        displayName: "Model",
        name: "model",
        type: "string",
        displayOptions: {
          show: {
            operation: ["chat"],
            modelMode: ["custom"],
          },
        },
        default: DEFAULT_MODEL,
        required: true,
        description:
          "Exact model ID from iranrouter.com/en/models. Free plan uses ':free'; pay-as-you-go keys omit ':free'.",
      },
      {
        displayName: "Model Name or ID",
        name: "modelFromList",
        type: "options",
        typeOptions: {
          loadOptionsMethod: "getModels",
        },
        displayOptions: {
          show: {
            operation: ["chat"],
            modelMode: ["fromList"],
          },
        },
        default: "",
        required: true,
        description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
      },
      {
        displayName: "System Prompt",
        name: "systemPrompt",
        type: "string",
        typeOptions: {
          rows: 3,
        },
        displayOptions: {
          show: {
            operation: ["chat"],
          },
        },
        default: "",
        description: "Optional system instruction sent before the user prompt",
      },
      {
        displayName: "Prompt",
        name: "prompt",
        type: "string",
        typeOptions: {
          rows: 4,
        },
        displayOptions: {
          show: {
            operation: ["chat"],
          },
        },
        default: "",
        required: true,
        description: "User message sent to the model",
      },
      {
        displayName: "Additional Options",
        name: "options",
        type: "collection",
        placeholder: "Add Option",
        default: {},
        displayOptions: {
          show: {
            operation: ["chat"],
          },
        },
        options: [
          {
            displayName: "Max Tokens",
            name: "maxTokens",
            type: "number",
            typeOptions: {
              minValue: 1,
              numberPrecision: 0,
            },
            default: 1024,
            description: "Maximum number of tokens to generate",
          },
          {
            displayName: "Temperature",
            name: "temperature",
            type: "number",
            typeOptions: {
              minValue: 0,
              maxValue: 2,
              numberStepSize: 0.1,
            },
            default: 0.7,
            description: "Sampling temperature between 0 and 2",
          },
          {
            displayName: "JSON Mode",
            name: "jsonMode",
            type: "boolean",
            default: false,
            description: "Whether to request a JSON object via response_format",
          },
        ],
      },
    ],
  };

  methods = {
    loadOptions: {
      async getModels(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
        let apiKey: string | undefined;
        try {
          const creds = (await this.getCredentials("iranRouterApi")) as IranRouterCredentials;
          apiKey = validateApiKey(creds.apiKey);
          const baseUrl = normalizeBaseUrl(creds.baseUrl);
          const data = await this.helpers.httpRequestWithAuthentication.call(this, "iranRouterApi", {
            method: "GET",
            url: `${baseUrl}/models`,
            json: true,
            timeout: 20_000,
          });
          return extractModelIds(data).map((id) => ({ name: id, value: id }));
        } catch (error) {
          throw new NodeOperationError(this.getNode(), formatCaughtError(error, apiKey));
        }
      },
    },
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const returnData: INodeExecutionData[] = [];
    const creds = (await this.getCredentials("iranRouterApi")) as IranRouterCredentials;
    const apiKey = validateApiKey(creds.apiKey);
    const baseUrl = normalizeBaseUrl(creds.baseUrl);

    for (let i = 0; i < items.length; i++) {
      try {
        const operation = this.getNodeParameter("operation", i) as string;

        if (operation === "listModels") {
          const data = await this.helpers.httpRequestWithAuthentication.call(this, "iranRouterApi", {
            method: "GET",
            url: `${baseUrl}/models`,
            json: true,
            timeout: 20_000,
          });
          const models = extractModelIds(data);
          returnData.push({
            json: { count: models.length, models },
            pairedItem: { item: i },
          });
          continue;
        }

        const modelMode = this.getNodeParameter("modelMode", i, "custom") as string;
        const model =
          modelMode === "fromList"
            ? (this.getNodeParameter("modelFromList", i) as string)
            : (this.getNodeParameter("model", i) as string);
        const systemPrompt = this.getNodeParameter("systemPrompt", i, "") as string;
        const prompt = this.getNodeParameter("prompt", i) as string;
        const options = this.getNodeParameter("options", i, {}) as {
          maxTokens?: number;
          temperature?: number;
          jsonMode?: boolean;
        };

        const body = buildChatPayload({
          model,
          systemPrompt,
          prompt,
          maxTokens: options.maxTokens,
          temperature: options.temperature,
          jsonMode: options.jsonMode,
        });

        const data = await this.helpers.httpRequestWithAuthentication.call(this, "iranRouterApi", {
          method: "POST",
          url: `${baseUrl}/chat/completions`,
          body,
          json: true,
          timeout: 60_000,
        });

        const result = extractAssistantMessage(data);
        returnData.push({
          json: {
            content: result.content,
            model: result.model || body.model,
            finishReason: result.finishReason,
            usage: result.usage,
          },
          pairedItem: { item: i },
        });
      } catch (error) {
        const safeMessage = formatCaughtError(error, apiKey);
        if (this.continueOnFail()) {
          returnData.push({
            json: { error: safeMessage },
            pairedItem: { item: i },
          });
          continue;
        }
        throw new NodeOperationError(this.getNode(), safeMessage, { itemIndex: i });
      }
    }

    return [returnData];
  }
}
