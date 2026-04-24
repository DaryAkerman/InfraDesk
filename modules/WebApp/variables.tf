variable "linux_web_apps" {
  description = "Map of Linux Web Apps to create"
  type = map(object({
    name                = string
    resource_group_name = string
    service_plan_name   = string
    sku_name            = string
    publish_method      = string # "code" or "container"
    https_only          = optional(bool, true)
    public_network_access_enabled = optional(bool, false)
    tags                = optional(map(string), {})
    virtual_network_subnet_id = string
    create_private_endpoint = optional(bool, true)
    private_endpoint_subnet_key = optional(string)
    private_endpoint_subnet_id = optional(string)
    private_endpoint_subresource_names = optional(list(string), ["sites"])
    private_endpoint_name = optional(string)
    private_service_connection_name = optional(string)
    is_manual_connection = optional(bool, false)
    request_message = optional(string)
    private_dns_zone_ids = optional(list(string), [])

    site_config = object({
      always_on                     = optional(bool, true)
      ftps_state                    = optional(string, "Disabled")
      http2_enabled                 = optional(bool, true)
      minimum_tls_version           = optional(string, "1.2")
      vnet_route_all_enabled        = optional(bool, false)
      health_check_path             = optional(string)
      health_check_eviction_time_in_min = optional(number)
      container_registry_use_managed_identity = optional(bool, false)
      container_registry_managed_identity_client_id = optional(string)
      app_command_line = optional(string)

      application_stack = optional(object({
        # For code-based deployments
        dotnet_version      = optional(string)
        java_version        = optional(string)
        node_version        = optional(string)
        php_version         = optional(string)
        python_version      = optional(string)
        ruby_version        = optional(string)
        java_server         = optional(string)
        java_server_version = optional(string)
        
        # For container-based deployments
        docker_image_name        = optional(string)
        // docker_registry_url      = optional(string)
        // docker_registry_username = optional(string)
        // docker_registry_password = optional(string)
      }))
      
      cors = optional(object({
        allowed_origins     = list(string)
        support_credentials = optional(bool, false)
      }))
      
      ip_restrictions = optional(list(object({
        name                      = optional(string)
        priority                  = optional(number)
        action                    = optional(string, "Allow")
        ip_address                = optional(string)
        virtual_network_subnet_id = optional(string)
        service_tag               = optional(string)
      })), [])
    })
    
    app_settings = optional(map(string), {})
    
    connection_strings = optional(list(object({
      name  = string
      type  = string
      value = string
    })), [])
    
    identity = optional(object({
      type         = string
      identity_ids = optional(list(string))
    }))
  }))
  default = {}

  validation {
    condition = alltrue([
      for k, v in var.linux_web_apps :
      contains(["code", "container"], v.publish_method)
    ])
    error_message = "publish_method must be either 'code' or 'container'."
  }

  validation {
    condition = alltrue([
      for k, v in var.linux_web_apps :
      (!try(v.public_network_access_enabled, false) || try(v.create_private_endpoint, true)) ? try(v.private_endpoint_subnet_id, null) != null : true
    ])
    error_message = "private_endpoint_subnet_id must be provided for Linux web apps when public access is disabled or create_private_endpoint is true."
  }
}

variable "windows_web_apps" {
  description = "Map of Windows Web Apps to create"
  type = map(object({
    name                = string
    resource_group_name = string
    service_plan_name   = string
    sku_name            = string
    publish_method      = string # "code" or "container"
    https_only          = optional(bool, true)
    public_network_access_enabled = optional(bool, false)
    tags                = optional(map(string), {})
    virtual_network_subnet_id = string
    create_private_endpoint = optional(bool, true)
    private_endpoint_subnet_key = optional(string)
    private_endpoint_subnet_id = optional(string)
    private_endpoint_subresource_names = optional(list(string), ["sites"])
    private_endpoint_name = optional(string)
    private_service_connection_name = optional(string)
    is_manual_connection = optional(bool, false)
    request_message = optional(string)

    site_config = object({
      always_on                     = optional(bool, true)
      ftps_state                    = optional(string, "Disabled")
      http2_enabled                 = optional(bool, true)
      minimum_tls_version           = optional(string, "1.2")
      vnet_route_all_enabled        = optional(bool, false)
      health_check_path             = optional(string)
      health_check_eviction_time_in_min = optional(number)
      container_registry_use_managed_identity = optional(bool, false)
      container_registry_managed_identity_client_id = optional(string)
      app_command_line = optional(string)

      application_stack = optional(object({
        # For code-based deployments
        current_stack          = optional(string)
        dotnet_version         = optional(string)
        dotnet_core_version    = optional(string)
        java_version           = optional(string)
        node_version           = optional(string)
        php_version            = optional(string)
        python                 = optional(bool)
        java_container         = optional(string)
        java_container_version = optional(string)
        
        # For container-based deployments
        docker_image_name        = optional(string)
        docker_registry_url      = optional(string)
        docker_registry_username = optional(string)
        docker_registry_password = optional(string)
      }))
      
      cors = optional(object({
        allowed_origins     = list(string)
        support_credentials = optional(bool, false)
      }))
      
      ip_restrictions = optional(list(object({
        name                      = optional(string)
        priority                  = optional(number)
        action                    = optional(string, "Allow")
        ip_address                = optional(string)
        virtual_network_subnet_id = optional(string)
        service_tag               = optional(string)
      })), [])
    })
    
    app_settings = optional(map(string), {})
    
    connection_strings = optional(list(object({
      name  = string
      type  = string
      value = string
    })), [])
    
    identity = optional(object({
      type         = string
      identity_ids = optional(list(string))
    }))
  }))
  default = {}

  validation {
    condition = alltrue([
      for k, v in var.windows_web_apps :
      contains(["code", "container"], v.publish_method)
    ])
    error_message = "publish_method must be either 'code' or 'container'."
  }

  validation {
    condition = alltrue([
      for k, v in var.windows_web_apps :
      (!try(v.public_network_access_enabled, false) || try(v.create_private_endpoint, true)) ? try(v.private_endpoint_subnet_id, null) != null : true
    ])
    error_message = "private_endpoint_subnet_id must be provided for Windows web apps when public access is disabled or create_private_endpoint is true."
  }
}

variable "common_tags" {
  description = "Common tags to apply to all resources"
  type        = map(string)
  default     = {}
}

variable "location" {
  type = string
  default = "israelcentral"
}
