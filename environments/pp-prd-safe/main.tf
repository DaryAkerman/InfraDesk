# ── Locals ──────────────────────────────────────────────────────────────────

locals {
  webapp_subnet_name = "snet-${var.environment}-webapp-s-01"
  pe_subnet_name     = "snet-${var.environment}-pe-s-01"
}

# ── Existing Resources ──────────────────────────────────────────────────────

data "azurerm_resource_group" "rg" {
  name = var.resource_group_name
}

data "azurerm_virtual_network" "vnet" {
  name                = var.vnet_name
  resource_group_name = var.resource_group_name
}

# ── Networking ───────────────────────────────────────────────────────────────

resource "azurerm_subnet" "webapp" {
  name                 = local.webapp_subnet_name
  virtual_network_name = var.vnet_name
  resource_group_name  = var.resource_group_name
  address_prefixes     = [var.webapp_subnet_address_prefix]

  delegation {
    name = "webapp-delegation"
    service_delegation {
      name    = "Microsoft.Web/serverFarms"
      actions = ["Microsoft.Network/virtualNetworks/subnets/action"]
    }
  }
}

resource "azurerm_subnet" "pe" {
  name                 = local.pe_subnet_name
  virtual_network_name = var.vnet_name
  resource_group_name  = var.resource_group_name
  address_prefixes     = [var.pe_subnet_address_prefix]
}

resource "azurerm_private_dns_zone" "webapp" {
  name                = "privatelink.azurewebsites.net"
  resource_group_name = var.resource_group_name
  tags                = var.common_tags
}

resource "azurerm_private_dns_zone_virtual_network_link" "webapp" {
  name                  = "pdnslink-${var.environment}-webapp-s-01"
  resource_group_name   = var.resource_group_name
  private_dns_zone_name = azurerm_private_dns_zone.webapp.name
  virtual_network_id    = data.azurerm_virtual_network.vnet.id
  registration_enabled  = false
  tags                  = var.common_tags
}

# ── Web Apps ────────────────────────────────────────────────────────────────

module "webapp" {
  source = "../../modules/WebApp"

  location    = var.location
  common_tags = var.common_tags

  linux_web_apps = {
    frontend = {
      name                = "app-fe-${var.environment}-s-01"
      resource_group_name = data.azurerm_resource_group.rg.name
      service_plan_name   = "asp-fe-${var.environment}-s-01"
      sku_name            = var.sku_name
      publish_method      = "code"

      virtual_network_subnet_id     = azurerm_subnet.webapp.id
      public_network_access_enabled = false
      create_private_endpoint       = true
      private_endpoint_subnet_id    = azurerm_subnet.pe.id
      private_dns_zone_ids          = [azurerm_private_dns_zone.webapp.id]

      site_config = {
        always_on              = true
        vnet_route_all_enabled = true
        app_command_line       = "node server.cjs"
        application_stack = {
          node_version = "20-lts"
        }
      }

      app_settings = {
        "WEBSITE_NODE_DEFAULT_VERSION"   = "~20"
        "SCM_DO_BUILD_DURING_DEPLOYMENT" = "true"
        "NODE_ENV"                       = var.node_env
        "BACKEND_URL"                    = "https://app-be-${var.environment}-s-01.azurewebsites.net"
        "VITE_AZURE_CLIENT_ID"           = "d6fd7f5a-9e88-4870-82ca-f4d1c375f317"
        "VITE_AZURE_TENANT_ID"           = "d41e1d6e-d944-4694-b440-5dd12273cf40"
        "VITE_API_SCOPE"                 = "api://d6fd7f5a-9e88-4870-82ca-f4d1c375f317/firewall.write"
        "VITE_API_BASE_URL"              = ""
      }

      tags = {}
    }

    backend = {
      name                = "app-be-${var.environment}-s-01"
      resource_group_name = data.azurerm_resource_group.rg.name
      service_plan_name   = "asp-be-${var.environment}-s-01"
      sku_name            = var.sku_name
      publish_method      = "code"

      virtual_network_subnet_id     = azurerm_subnet.webapp.id
      public_network_access_enabled = false
      create_private_endpoint       = true
      private_endpoint_subnet_id    = azurerm_subnet.pe.id
      private_dns_zone_ids          = [azurerm_private_dns_zone.webapp.id]

      site_config = {
        always_on              = true
        vnet_route_all_enabled = true
        app_command_line       = "node dist/index.js"
        health_check_path                 = "/health"
        health_check_eviction_time_in_min = 10
        application_stack = {
          node_version = "20-lts"
        }
      }

      app_settings = {
        "WEBSITE_NODE_DEFAULT_VERSION"          = "~20"
        "SCM_DO_BUILD_DURING_DEPLOYMENT"        = "true"
        "NODE_ENV"                              = var.node_env
        "CLIENT_ORIGIN"                         = "https://app-fe-${var.environment}-s-01.azurewebsites.net"
        "SKIP_AUTH"                             = "false"
        "AZURE_TENANT_ID"                       = "d41e1d6e-d944-4694-b440-5dd12273cf40"
        "JWT_AUDIENCE"                          = "api://d6fd7f5a-9e88-4870-82ca-f4d1c375f317"
        "AZURE_STORAGE_ACCOUNT_URL_DEV"         = var.azure_storage_account_url_dev
        "BLOB_CONTAINER_NAME_DEV"               = var.blob_container_name_dev
        "AZURE_STORAGE_ACCOUNT_URL_PP_PRD"      = var.azure_storage_account_url_pp_prd
        "BLOB_CONTAINER_NAME_PP_PRD"            = var.blob_container_name_pp_prd
        "AZURE_STORAGE_ACCOUNT_URL_PP_PRD_SAFE" = var.azure_storage_account_url_pp_prd_safe
        "BLOB_CONTAINER_NAME_PP_PRD_SAFE"       = var.blob_container_name_pp_prd_safe
        "BLOB_ENCRYPTION_PASSWORD"              = var.blob_encryption_password
        "POLICY_DEV"                            = var.policy_dev
        "POLICY_PP_PRD"                         = var.policy_pp_prd
        "POLICY_PP_PRD_SAFE"                    = var.policy_pp_prd_safe
        "AZURE_DEVOPS_PAT"                      = var.azure_devops_pat
      }

      identity = {
        type = "SystemAssigned"
      }

      tags = {}
    }
  }
}
