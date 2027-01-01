import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
  Icon,
} from "n8n-workflow";

export class IranRouterApi implements ICredentialType {
  name = "iranRouterApi";
  displayName = "IranRouter API";
  icon: Icon = {
    light: "file:../nodes/IranRouter/iranrouter.svg",
    dark: "file:../nodes/IranRouter/iranrouter.dark.svg",
  };
  documentationUrl = "https://iranrouter.com/en/docs/guides/tools/n8n";

  properties: INodeProperties[] = [
    {
      displayName: "API Key",
      name: "apiKey",
      type: "string",
      typeOptions: { password: true },
      default: "",
      required: true,
      placeholder: "ir-...",
      description: "Your IranRouter API key (starts with ir-). Create a dedicated key with a daily budget limit.",
    },
    {
      displayName: "Base URL",
      name: "baseUrl",
      type: "string",
      default: "https://iranrouter.com/v1",
      required: true,
      description: "Official OpenAI-compatible IranRouter API base URL (stop at /v1).",
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: "generic",
    properties: {
      headers: {
        Authorization: "=Bearer {{$credentials.apiKey}}",
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: "={{$credentials.baseUrl}}",
      url: "/models",
      method: "GET",
    },
  };
}
