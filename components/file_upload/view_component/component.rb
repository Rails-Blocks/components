# frozen_string_literal: true

module FileUpload
  # Enhances a real <input type="file"> with the file-upload Stimulus controller: files can be dropped,
  # previewed, validated and removed one by one, and the form submits exactly what is on screen.
  #
  #   <%= render FileUpload::Component.new(name: "project[files]", label: "Files") %>
  #   <%= render FileUpload::Component.new(variant: :avatar, name: "user[avatar]", label: "Profile photo",
  #                                        attachments: current_user.avatar) %>
  class Component < ViewComponent::Base
    VARIANTS = %i[dropzone button images avatar].freeze
    WRAPPER_CLASSES = {
      dropzone: "w-full max-w-md",
      button: "w-full max-w-sm",
      images: "w-full max-w-md",
      avatar: "flex w-full max-w-sm items-center gap-4"
    }.freeze
    DROPZONE_ACTIONS = "click->file-upload#open keydown.enter->file-upload#open keydown.space->file-upload#open:prevent"

    attr_reader :variant, :label, :multiple, :name, :input_id, :hint, :hint_id, :max_files, :accept, :required, :error

    # @param name [String] The input name, e.g. "project[files]". "[]" is added for multiple uploads.
    # @param label [String] Visible label (the photo title for :avatar)
    # @param variant [Symbol] :dropzone, :button (one file), :images (photo grid) or :avatar (one photo) (default: :dropzone)
    # @param id [String] The input id (default: derived from name)
    # @param hint [String] Help text, e.g. "PDF or PNG, up to 2 MB each."
    # @param multiple [Boolean] Allow several files (default: true for :dropzone, false for :button). :images is always multiple, :avatar never
    # @param accept [String] Accepted types, e.g. ".pdf,image/*" (default: nil, "image/*" for :images and :avatar)
    # @param max_files [Integer] Maximum number of files, 0 for no limit (default: 0)
    # @param max_size [Integer] Maximum size per file in bytes, e.g. 5.megabytes (default: 0)
    # @param required [Boolean] Require at least one file (default: false)
    # @param direct_upload [Boolean] Upload with Active Storage direct uploads, with progress per file (default: false)
    # @param auto_upload [Boolean] Direct-upload each file as soon as it is added instead of when the form submits.
    #   Implies direct_upload (default: false)
    # @param attachments [Array] Files already attached: Active Storage attachments, or hashes with
    #   :name, :signed_id and optional :size (bytes) and :url (image preview). Files that aren't saved yet
    #   (the form is shown again after a failed validation) are skipped
    # @param error [String] Server-side error shown under the field, e.g. form.object.errors.full_messages_for(:files).to_sentence
    # @param classes [String] Additional CSS classes for the wrapper
    # @param html_options [Hash] Other HTML attributes for the wrapper (id, data, …)
    def initialize(name:, label:, variant: :dropzone, id: nil, hint: nil, multiple: nil, accept: :default, max_files: 0,
                   max_size: 0, required: false, direct_upload: false, auto_upload: false, attachments: [], error: nil, classes: nil, html_options: {})
      super()

      @variant = variant.to_sym
      raise ArgumentError, "variant must be one of #{VARIANTS.join(', ')}" unless VARIANTS.include?(@variant)

      @label = label
      @multiple = { images: true, avatar: false }.fetch(@variant) { multiple.nil? ? @variant == :dropzone : multiple }
      @name = name.to_s
      @name = "#{@name}[]" if @multiple && !@name.end_with?("[]")
      @input_id = id.presence || @name.delete_suffix("[]").delete("]").tr("^-a-zA-Z0-9:.", "_")
      @hint = hint.presence
      @hint_id = "#{@input_id}_hint" if @hint
      @accept = accept == :default ? ("image/*" if %i[images avatar].include?(@variant)) : accept
      @max_files = @multiple ? max_files.to_i : 0
      @max_size = max_size.to_i
      @required = required
      @auto_upload = auto_upload
      @direct_upload = direct_upload || auto_upload
      @attachments = attachments
      @error = error.presence
      @classes = classes
      @html_options = html_options
    end

    def attachments
      @normalized_attachments ||= begin
        list = Array.wrap(@attachments).filter_map do |attachment|
          next if attachment.respond_to?(:attached?) && !attachment.attached?
          next if attachment.respond_to?(:blob) && attachment.blob&.new_record? # no signed_id until it is saved
          next attachment.symbolize_keys.slice(:name, :signed_id, :size, :url) if attachment.is_a?(Hash)

          { name: attachment.filename.to_s, signed_id: attachment.signed_id, size: attachment.byte_size,
            url: (helpers.url_for(attachment) if attachment.image?) }
        end
        multiple ? list : list.first(1)
      end
    end

    def wrapper_attributes
      extra_data = (@html_options[:data] || {}).dup
      data = { controller: [extra_data.delete(:controller), "file-upload"].compact.join(" ") }
      data[:file_upload_max_files_value] = max_files if max_files.positive?
      data[:file_upload_max_size_value] = @max_size if @max_size.positive?
      data[:file_upload_auto_upload_value] = true if @auto_upload

      @html_options.except(:data, :class).merge(
        class: ["group/upload mx-auto", WRAPPER_CLASSES.fetch(variant), @classes, @html_options[:class]].compact.join(" "),
        data: extra_data.merge(data)
      )
    end

    def direct_upload_url
      helpers.rails_direct_uploads_url if @direct_upload
    end

    def dropzone_actions
      DROPZONE_ACTIONS
    end
  end
end
