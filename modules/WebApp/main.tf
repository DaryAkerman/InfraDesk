# Linux App Service Plan
resource "azurerm_service_plan" "linux" {
  for_each = var.linux_web_apps

  name                = each.value.service_plan_name
  location            = var.location
  resource_group_name = each.value.resource_group_name
  os_type             = "Linux"
  sku_name            = each.value.sku_name

  tags = merge(
    var.common_tags,
    each.value.tags
  )

  lifecycle {
    ignore_changes = [
      tags
    ]
  }
}

# Windows App Service Plan
resource "azurerm_service_plan" "windows" {
  for_each = var.windows_web_apps

  name                = each.value.service_plan_name
  location            = var.location
  resource_group_name = each.value.resource_group_name
  os_type             = "Windows"
  sku_name            = each.value.sku_name

  tags = merge(
    var.common_tags,
    each.value.tags
  )

  lifecycle {
    ignore_changes = [
      tags
    ]
  }
}

# Linux Web App - Code Based
resource "azurerm_linux_web_app" "code" {
  for_each = {
    for k, v in var.linux_web_apps : k => v
    if v.publish_method == "code"
  }

  name                = each.value.name
  location            = var.location
  resource_group_name = each.value.resource_group_name
  service_plan_id     = azurerm_service_plan.linux[each.key].id
  virtual_network_subnet_id = each.value.virtual_network_subnet_id
  ftp_publish_basic_authentication_enabled = false
  webdeploy_publish_basic_authentication_enabled = false
  

  https_only                    = lookup(each.value, "https_only", true)
  public_network_access_enabled = lookup(each.value, "public_network_access_enabled", false)

  site_config {
    always_on                               = lookup(each.value.site_config, "always_on", true)
    ftps_state                              = lookup(each.value.site_config, "ftps_state", "Disabled")
    http2_enabled                           = lookup(each.value.site_config, "http2_enabled", true)
    minimum_tls_version                     = lookup(each.value.site_config, "minimum_tls_version", "1.2")
    vnet_route_all_enabled                  = lookup(each.value.site_config, "vnet_route_all_enabled", false)
    health_check_path                       = lookup(each.value.site_config, "health_check_path", null)
    health_check_eviction_time_in_min       = lookup(each.value.site_config, "health_check_eviction_time_in_min", null)
    app_command_line                        = lookup(each.value.site_config, "app_command_line", null)

    dynamic "application_stack" {
      for_each = lookup(each.value.site_config, "application_stack", null) != null ? [each.value.site_config.application_stack] : []
      content {
        dotnet_version              = lookup(application_stack.value, "dotnet_version", null)
        java_version                = lookup(application_stack.value, "java_version", null)
        node_version                = lookup(application_stack.value, "node_version", null)
        php_version                 = lookup(application_stack.value, "php_version", null)
        python_version              = lookup(application_stack.value, "python_version", null)
        ruby_version                = lookup(application_stack.value, "ruby_version", null)
        java_server                 = lookup(application_stack.value, "java_server", null)
        java_server_version         = lookup(application_stack.value, "java_server_version", null)
      }
    }

    dynamic "cors" {
      for_each = lookup(each.value.site_config, "cors", null) != null ? [each.value.site_config.cors] : []
      content {
        allowed_origins     = lookup(cors.value, "allowed_origins", [])
        support_credentials = lookup(cors.value, "support_credentials", false)
      }
    }

    dynamic "ip_restriction" {
      for_each = lookup(each.value.site_config, "ip_restrictions", [])
      content {
        name                      = lookup(ip_restriction.value, "name", null)
        priority                  = lookup(ip_restriction.value, "priority", null)
        action                    = lookup(ip_restriction.value, "action", "Allow")
        ip_address                = lookup(ip_restriction.value, "ip_address", null)
        virtual_network_subnet_id = lookup(ip_restriction.value, "virtual_network_subnet_id", null)
        service_tag               = lookup(ip_restriction.value, "service_tag", null)
      }
    }
  }

  app_settings = lookup(each.value, "app_settings", {})

  dynamic "connection_string" {
    for_each = lookup(each.value, "connection_strings", [])
    content {
      name  = connection_string.value.name
      type  = connection_string.value.type
      value = connection_string.value.value
    }
  }

  dynamic "identity" {
    for_each = lookup(each.value, "identity", null) != null ? [each.value.identity] : []
    content {
      type         = identity.value.type
      identity_ids = lookup(identity.value, "identity_ids", null)
    }
  }

  tags = merge(
    var.common_tags,
    each.value.tags
  )

  lifecycle {
    ignore_changes = [
      app_settings["WEBSITE_ENABLE_SYNC_UPDATE_SITE"],
      tags
    ]
  }
}

# Linux Web App - Container Based
resource "azurerm_linux_web_app" "container" {
  for_each = {
    for k, v in var.linux_web_apps : k => v
    if v.publish_method == "container"
  }

  name                = each.value.name
  location            = var.location
  resource_group_name = each.value.resource_group_name
  service_plan_id     = azurerm_service_plan.linux[each.key].id
  virtual_network_subnet_id = each.value.virtual_network_subnet_id
  ftp_publish_basic_authentication_enabled = false
  webdeploy_publish_basic_authentication_enabled = false

  https_only                    = lookup(each.value, "https_only", true)
  public_network_access_enabled = lookup(each.value, "public_network_access_enabled", false)

  site_config {
    always_on                               = lookup(each.value.site_config, "always_on", true)
    ftps_state                              = lookup(each.value.site_config, "ftps_state", "Disabled")
    http2_enabled                           = lookup(each.value.site_config, "http2_enabled", true)
    minimum_tls_version                     = lookup(each.value.site_config, "minimum_tls_version", "1.2")
    vnet_route_all_enabled                  = lookup(each.value.site_config, "vnet_route_all_enabled", false)
    health_check_path                       = lookup(each.value.site_config, "health_check_path", null)
    health_check_eviction_time_in_min       = lookup(each.value.site_config, "health_check_eviction_time_in_min", null)
    container_registry_use_managed_identity = lookup(each.value.site_config, "container_registry_use_managed_identity", false)
    container_registry_managed_identity_client_id = lookup(each.value.site_config, "container_registry_managed_identity_client_id", null)
    app_command_line                              = lookup(each.value.site_config, "app_command_line", null)

    dynamic "application_stack" {
      for_each = lookup(each.value.site_config, "application_stack", null) != null ? [each.value.site_config.application_stack] : []
      content {
        docker_image_name   = lookup(application_stack.value, "docker_image_name", null)
        // docker_registry_url = lookup(application_stack.value, "docker_registry_url", null)
        // docker_registry_username = lookup(application_stack.value, "docker_registry_username", null)
        // docker_registry_password = lookup(application_stack.value, "docker_registry_password", null)
        // docker_image_tag         = lookup(application_stack.value, "docker_image_tag", null)
      }
    }

    dynamic "cors" {
      for_each = lookup(each.value.site_config, "cors", null) != null ? [each.value.site_config.cors] : []
      content {
        allowed_origins     = lookup(cors.value, "allowed_origins", [])
        support_credentials = lookup(cors.value, "support_credentials", false)
      }
    }

    dynamic "ip_restriction" {
      for_each = lookup(each.value.site_config, "ip_restrictions", [])
      content {
        name                      = lookup(ip_restriction.value, "name", null)
        priority                  = lookup(ip_restriction.value, "priority", null)
        action                    = lookup(ip_restriction.value, "action", "Allow")
        ip_address                = lookup(ip_restriction.value, "ip_address", null)
        virtual_network_subnet_id = lookup(ip_restriction.value, "virtual_network_subnet_id", null)
        service_tag               = lookup(ip_restriction.value, "service_tag", null)
      }
    }
  }

  app_settings = lookup(each.value, "app_settings", {})

  dynamic "connection_string" {
    for_each = lookup(each.value, "connection_strings", [])
    content {
      name  = connection_string.value.name
      type  = connection_string.value.type
      value = connection_string.value.value
    }
  }

  dynamic "identity" {
    for_each = lookup(each.value, "identity", null) != null ? [each.value.identity] : []
    content {
      type         = identity.value.type
      identity_ids = lookup(identity.value, "identity_ids", null)
    }
  }

  tags = merge(
    var.common_tags,
    each.value.tags
  )

  lifecycle {
    ignore_changes = [
      app_settings["WEBSITE_ENABLE_SYNC_UPDATE_SITE"],
      app_settings["DOCKER_REGISTRY_SERVER_PASSWORD"],
      tags
    ]
  }
}

# Windows Web App - Code Based
resource "azurerm_windows_web_app" "code" {
  for_each = {
    for k, v in var.windows_web_apps : k => v
    if v.publish_method == "code"
  }

  name                = each.value.name
  location            = var.location
  resource_group_name = each.value.resource_group_name
  service_plan_id     = azurerm_service_plan.windows[each.key].id
  virtual_network_subnet_id = each.value.virtual_network_subnet_id
  ftp_publish_basic_authentication_enabled = false
  webdeploy_publish_basic_authentication_enabled = false

  https_only                    = lookup(each.value, "https_only", true)
  public_network_access_enabled = lookup(each.value, "public_network_access_enabled", false)

  site_config {
    always_on                               = lookup(each.value.site_config, "always_on", true)
    ftps_state                              = lookup(each.value.site_config, "ftps_state", "Disabled")
    http2_enabled                           = lookup(each.value.site_config, "http2_enabled", true)
    minimum_tls_version                     = lookup(each.value.site_config, "minimum_tls_version", "1.2")
    vnet_route_all_enabled                  = lookup(each.value.site_config, "vnet_route_all_enabled", false)
    health_check_path                       = lookup(each.value.site_config, "health_check_path", null)
    health_check_eviction_time_in_min       = lookup(each.value.site_config, "health_check_eviction_time_in_min", null)
    app_command_line                        = lookup(each.value.site_config, "app_command_line", null)

    dynamic "application_stack" {
      for_each = lookup(each.value.site_config, "application_stack", null) != null ? [each.value.site_config.application_stack] : []
      content {
        current_stack             = lookup(application_stack.value, "current_stack", null)
        dotnet_version            = lookup(application_stack.value, "dotnet_version", null)
        dotnet_core_version       = lookup(application_stack.value, "dotnet_core_version", null)
        java_version              = lookup(application_stack.value, "java_version", null)
        node_version              = lookup(application_stack.value, "node_version", null)
        php_version               = lookup(application_stack.value, "php_version", null)
        python                    = lookup(application_stack.value, "python", null)
        java_container            = lookup(application_stack.value, "java_container", null)
        java_container_version    = lookup(application_stack.value, "java_container_version", null)
      }
    }

    dynamic "cors" {
      for_each = lookup(each.value.site_config, "cors", null) != null ? [each.value.site_config.cors] : []
      content {
        allowed_origins     = lookup(cors.value, "allowed_origins", [])
        support_credentials = lookup(cors.value, "support_credentials", false)
      }
    }

    dynamic "ip_restriction" {
      for_each = lookup(each.value.site_config, "ip_restrictions", [])
      content {
        name                      = lookup(ip_restriction.value, "name", null)
        priority                  = lookup(ip_restriction.value, "priority", null)
        action                    = lookup(ip_restriction.value, "action", "Allow")
        ip_address                = lookup(ip_restriction.value, "ip_address", null)
        virtual_network_subnet_id = lookup(ip_restriction.value, "virtual_network_subnet_id", null)
        service_tag               = lookup(ip_restriction.value, "service_tag", null)
      }
    }
  }

  app_settings = lookup(each.value, "app_settings", {})

  dynamic "connection_string" {
    for_each = lookup(each.value, "connection_strings", [])
    content {
      name  = connection_string.value.name
      type  = connection_string.value.type
      value = connection_string.value.value
    }
  }

  dynamic "identity" {
    for_each = lookup(each.value, "identity", null) != null ? [each.value.identity] : []
    content {
      type         = identity.value.type
      identity_ids = lookup(identity.value, "identity_ids", null)
    }
  }

  tags = merge(
    var.common_tags,
    each.value.tags
  )

  lifecycle {
    ignore_changes = [
      app_settings["WEBSITE_ENABLE_SYNC_UPDATE_SITE"],tags
    ]
  }
}

# Windows Web App - Container Based
resource "azurerm_windows_web_app" "container" {
  for_each = {
    for k, v in var.windows_web_apps : k => v
    if v.publish_method == "container"
  }

  name                = each.value.name
  location            = var.location
  resource_group_name = each.value.resource_group_name
  service_plan_id     = azurerm_service_plan.windows[each.key].id
  virtual_network_subnet_id = each.value.virtual_network_subnet_id
  ftp_publish_basic_authentication_enabled = false
  webdeploy_publish_basic_authentication_enabled = false

  https_only                    = lookup(each.value, "https_only", true)
  public_network_access_enabled = lookup(each.value, "public_network_access_enabled", false)

  site_config {
    always_on                               = lookup(each.value.site_config, "always_on", true)
    ftps_state                              = lookup(each.value.site_config, "ftps_state", "Disabled")
    http2_enabled                           = lookup(each.value.site_config, "http2_enabled", true)
    minimum_tls_version                     = lookup(each.value.site_config, "minimum_tls_version", "1.2")
    vnet_route_all_enabled                  = lookup(each.value.site_config, "vnet_route_all_enabled", false)
    health_check_path                       = lookup(each.value.site_config, "health_check_path", null)
    health_check_eviction_time_in_min       = lookup(each.value.site_config, "health_check_eviction_time_in_min", null)
    container_registry_use_managed_identity = lookup(each.value.site_config, "container_registry_use_managed_identity", false)
    container_registry_managed_identity_client_id = lookup(each.value.site_config, "container_registry_managed_identity_client_id", null)
    app_command_line                              = lookup(each.value.site_config, "app_command_line", null)

    dynamic "application_stack" {
      for_each = lookup(each.value.site_config, "application_stack", null) != null ? [each.value.site_config.application_stack] : []
      content {
        docker_image_name        = lookup(application_stack.value, "docker_image_name", null)
        docker_registry_url      = lookup(application_stack.value, "docker_registry_url", null)
        docker_registry_username = lookup(application_stack.value, "docker_registry_username", null)
        docker_registry_password = lookup(application_stack.value, "docker_registry_password", null)
      }
    }

    dynamic "cors" {
      for_each = lookup(each.value.site_config, "cors", null) != null ? [each.value.site_config.cors] : []
      content {
        allowed_origins     = lookup(cors.value, "allowed_origins", [])
        support_credentials = lookup(cors.value, "support_credentials", false)
      }
    }

    dynamic "ip_restriction" {
      for_each = lookup(each.value.site_config, "ip_restrictions", [])
      content {
        name                      = lookup(ip_restriction.value, "name", null)
        priority                  = lookup(ip_restriction.value, "priority", null)
        action                    = lookup(ip_restriction.value, "action", "Allow")
        ip_address                = lookup(ip_restriction.value, "ip_address", null)
        virtual_network_subnet_id = lookup(ip_restriction.value, "virtual_network_subnet_id", null)
        service_tag               = lookup(ip_restriction.value, "service_tag", null)
      }
    }
  }

  app_settings = lookup(each.value, "app_settings", {})

  dynamic "connection_string" {
    for_each = lookup(each.value, "connection_strings", [])
    content {
      name  = connection_string.value.name
      type  = connection_string.value.type
      value = connection_string.value.value
    }
  }

  dynamic "identity" {
    for_each = lookup(each.value, "identity", null) != null ? [each.value.identity] : []
    content {
      type         = identity.value.type
      identity_ids = lookup(identity.value, "identity_ids", null)
    }
  }

  tags = merge(
    var.common_tags,
    each.value.tags
  )

  lifecycle {
    ignore_changes = [
      app_settings["WEBSITE_ENABLE_SYNC_UPDATE_SITE"],
      app_settings["DOCKER_REGISTRY_SERVER_PASSWORD"],
      tags
    ]
  }
}

locals {
  linux_app_configs = var.linux_web_apps
  windows_app_configs = var.windows_web_apps

  app_private_endpoints = merge(
    {
      for k, v in azurerm_linux_web_app.code : k => merge(local.linux_app_configs[k], {
        app_id = v.id
        app_name = v.name
      })
    },
    {
      for k, v in azurerm_linux_web_app.container : k => merge(local.linux_app_configs[k], {
        app_id = v.id
        app_name = v.name
      })
    },
    {
      for k, v in azurerm_windows_web_app.code : k => merge(local.windows_app_configs[k], {
        app_id = v.id
        app_name = v.name
      })
    },
    {
      for k, v in azurerm_windows_web_app.container : k => merge(local.windows_app_configs[k], {
        app_id = v.id
        app_name = v.name
      })
    }
  )
}

module "private_endpoint" {
  source = "../Network/private-endpoint"
  for_each = {
    for k, v in local.app_private_endpoints :
    k => v
    if (lookup(v, "create_private_endpoint", true) || !lookup(v, "public_network_access_enabled", false))
  }

  name                            = coalesce(try(each.value.private_endpoint_name, null), "pe-${each.value.app_name}")
  location                        = var.location
  resource_group_name             = each.value.resource_group_name
  subnet_id                       = each.value.private_endpoint_subnet_id
  target_resource_id              = each.value.app_id
  subresource_names               = lookup(each.value, "private_endpoint_subresource_names", ["sites"])
  is_manual_connection            = lookup(each.value, "is_manual_connection", false)
  request_message                 = lookup(each.value, "request_message", null)
  private_service_connection_name = lookup(each.value, "private_service_connection_name", null)
  private_dns_zone_ids            = lookup(each.value, "private_dns_zone_ids", [])
}
