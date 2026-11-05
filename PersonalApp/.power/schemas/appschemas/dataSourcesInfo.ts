/*!
 * Copyright (C) Microsoft Corporation. All rights reserved.
 * This file is auto-generated. Do not modify it manually.
 * Changes to this file may be overwritten.
 */

export const dataSourcesInfo = {
  "cr6ca_alloc_categories": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_alloc_categoryid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cr6ca_appsettings": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_appsettingid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cr6ca_assets": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_assetid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cr6ca_budgetcategories": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_budgetcategoryid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cr6ca_budgets": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_budgetid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cr6ca_categories": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_categoryid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cr6ca_expenses": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_expenseid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cr6ca_expensetemplates": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_expensetemplateid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cr6ca_goals": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_goalid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cr6ca_incomes": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_incomeid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cr6ca_merchants": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_merchantid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cr6ca_positions": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_positionid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cr6ca_receivableinstallments": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_receivableinstallmentid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cr6ca_receivables": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_receivableid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cr6ca_rf_contributions": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_rf_contributionid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cr6ca_wealthadjustments": {
    "tableId": "",
    "version": "",
    "primaryKey": "cr6ca_wealthadjustmentid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "fincontrol_atualizarcota__esviabot_o": {
    "tableId": "",
    "version": "",
    "primaryKey": "",
    "dataSourceType": "Connector",
    "apis": {
      "Run": {
        "path": "/{connectionId}/triggers/manual/run",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "input",
            "in": "body",
            "required": true,
            "type": "object"
          },
          {
            "name": "api-version",
            "in": "query",
            "required": true,
            "type": "string"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "object"
          }
        }
      }
    }
  }
};
