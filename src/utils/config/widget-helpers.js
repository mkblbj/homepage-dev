import { promises as fs } from "fs";
import path from "path";

import yaml from "js-yaml";

import checkAndCopyConfig, { CONF_DIR, substituteEnvironmentVars } from "utils/config/config";

export async function widgetsFromConfig() {
  checkAndCopyConfig("widgets.yaml");

  const widgetsYaml = path.join(CONF_DIR, "widgets.yaml");
  const rawFileContents = await fs.readFile(widgetsYaml, "utf8");
  const fileContents = substituteEnvironmentVars(rawFileContents);
  const widgets = yaml.load(fileContents);

  if (!widgets) return [];

  // map easy to write YAML objects into easy to consume JS arrays
  const widgetsArray = widgets.map((group, index) => ({
    type: Object.keys(group)[0],
    options: {
      index,
      ...group[Object.keys(group)[0]],
    },
  }));
  return widgetsArray;
}

// Options only the server reads, per widget type: they can name private accounts.
const SERVER_ONLY_OPTIONS = {
  uogptquota: ["accounts"],
};

export async function cleanWidgetGroups(widgets) {
  return widgets.filter((widget) => widget?.options?.enabled !== false).map((widget, index) => {
    const sanitizedOptions = { ...widget.options };
    const sanitizedIndex = sanitizedOptions.index ?? index;
    const optionKeys = Object.keys(sanitizedOptions);

    // delete private options from the sanitized options
    ["username", "password", "key", "apiKey"].forEach((pO) => {
      if (optionKeys.includes(pO)) {
        delete sanitizedOptions[pO];
      }
    });

    (SERVER_ONLY_OPTIONS[widget.type] ?? []).forEach((option) => {
      delete sanitizedOptions[option];
    });

    // delete url from the sanitized options if the widget is not a search or glances widget
    if (widget.type !== "search" && widget.type !== "glances" && optionKeys.includes("url")) {
      delete sanitizedOptions.url;
    }

    return {
      type: widget.type,
      options: {
        ...sanitizedOptions,
        index: sanitizedIndex,
      },
    };
  });
}

export async function getPrivateWidgetOptions(type, widgetIndex) {
  const widgets = await widgetsFromConfig();

  const privateOptions =
    widgets.map((widget) => {
      const { index, url, username, password, key, apiKey } = widget.options;
      const serverOnly = Object.fromEntries(
        (SERVER_ONLY_OPTIONS[widget.type] ?? [])
          .filter((option) => option in widget.options)
          .map((option) => [option, widget.options[option]]),
      );

      return {
        type: widget.type,
        options: {
          index,
          url,
          username,
          password,
          key,
          apiKey,
          ...serverOnly,
        },
      };
    }) || {};

  return type !== undefined && widgetIndex !== undefined
    ? privateOptions.find((o) => o.type === type && o.options.index === parseInt(widgetIndex, 10))?.options
    : privateOptions;
}
